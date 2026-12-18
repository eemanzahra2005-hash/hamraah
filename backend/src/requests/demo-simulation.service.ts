// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { RequestStatus, Role } from '../common/enums';
import { ProvidersService } from '../providers/providers.service';
import { StartSimulationDto } from './dto/tracking.dto';
import { ServiceRequest } from './entities/service-request.entity';
import { DRIVING_STATUSES, LiveTrackingService } from './live-tracking.service';
import { ProviderJobsService } from './provider-jobs.service';
import { JOB_STATUSES } from './request-state-machine';
import { pathLengthKm, RoutePoint, samplePath } from './route-math';

// One position every 2 seconds
export const DEMO_TICK_MS = 2000;
// About one point every 50 m of road, but between 10 and 45 points, so a
// demo drive always takes between 20 and 90 seconds
export const DEMO_STEP_KM = 0.05;
export const DEMO_MIN_STEPS = 10;
export const DEMO_MAX_STEPS = 45;

export function demoSteps(routeKm: number): number {
  const steps = Math.ceil(routeKm / DEMO_STEP_KM);
  return Math.min(DEMO_MAX_STEPS, Math.max(DEMO_MIN_STEPS, steps));
}

// One running simulation
interface SimulationRun {
  requestId: string;
  providerId: string;
  providerUser: AuthUser; // status steps are taken AS the provider
  points: RoutePoint[]; // the drive, one point per tick
  next: number; // index of the next point to send
  autoStatus: boolean;
  busy: boolean; // a tick is still running: never two at the same time
}

// Day 9: DEMO SIMULATION, to show live tracking on ONE laptop without a
// second phone driving around Islamabad.
// It plans the real route (OSRM), cuts it into evenly spaced points, and
// every 2 seconds "moves" the assigned provider to the next point through
// LiveTrackingService.moveProvider(): the same code a real phone goes
// through, so the customer's map and the share page get the same
// "provider:location" events. With autoStatus it also does what the rider
// would: ON_THE_WAY at the start and ARRIVED at the end, through
// ProviderJobsService.updateStatus() (same state machine, same rules: a
// fuel job still needs the fuel paid before ON_THE_WAY).
//
// Who may run it: an ADMIN always. With DEMO_MODE=true in .env, also the
// request's customer and its provider (the "Simulate drive" button).
//
// Timers: setInterval registered in SchedulerRegistry (like the dispatcher's
// 45 s offer timeouts), and all stopped in onModuleDestroy, so no timer
// outlives the app (or a test).
@Injectable()
export class DemoSimulationService implements OnModuleDestroy {
  private readonly logger = new Logger(DemoSimulationService.name);
  private readonly runs = new Map<string, SimulationRun>();
  private readonly starting = new Set<string>(); // start() in progress

  constructor(
    private readonly config: ConfigService,
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly liveTracking: LiveTrackingService,
    private readonly providerJobs: ProviderJobsService,
    private readonly providersService: ProvidersService,
  ) {}

  // DEMO_MODE=true in .env (anything else, or nothing, = off)
  get demoMode(): boolean {
    return (
      this.config.get<string>('DEMO_MODE')?.trim().toLowerCase() === 'true'
    );
  }

  // ---------- GET /api/requests/:id/demo/simulate ----------

  // May I start it, and is it running? (the frontend shows the button)
  async info(user: AuthUser, requestId: string) {
    const request = await this.liveTracking.loadForViewer(user, requestId);
    const run = this.runs.get(requestId);
    return {
      requestId,
      demoMode: this.demoMode,
      allowed: await this.mayControl(user, request),
      running: Boolean(run),
      step: run?.next ?? 0,
      steps: run?.points.length ?? 0,
      intervalMs: DEMO_TICK_MS,
    };
  }

  // ---------- POST /api/requests/:id/demo/simulate ----------

  async start(user: AuthUser, requestId: string, dto: StartSimulationDto) {
    const request = await this.liveTracking.loadForViewer(user, requestId);
    await this.assertMayControl(user, request);
    if (this.runs.has(requestId) || this.starting.has(requestId)) {
      throw new ConflictException(
        'A demo simulation is already running for this request',
      );
    }
    if (!request.provider || !DRIVING_STATUSES.includes(request.status)) {
      throw new ConflictException(
        request.providerId
          ? `The provider is already ${request.status}: there is nothing left to drive`
          : 'No provider has accepted this request yet',
      );
    }

    // Reserved BEFORE the first await below, so a double click cannot
    // start two simulations of the same request
    this.starting.add(requestId);
    try {
      // A fresh route from where the provider is now
      this.liveTracking.forget(requestId);
      const route = await this.liveTracking.routeFor(request);
      const routeKm = pathLengthKm(route.path);
      if (route.path.length < 2 || routeKm < 0.02) {
        throw new ConflictException('The provider is already at the customer');
      }
      const steps = demoSteps(routeKm);
      const providerUser: AuthUser = {
        id: request.provider.user.id,
        name: request.provider.user.name,
        email: request.provider.user.email,
        role: Role.PROVIDER,
      };
      const autoStatus = dto.autoStatus ?? true;

      // Like the rider pressing "On my way" (409 if not allowed yet)
      if (autoStatus && request.status === RequestStatus.ACCEPTED) {
        await this.providerJobs.updateStatus(providerUser, requestId, {
          status: RequestStatus.ON_THE_WAY,
        });
      }

      const run: SimulationRun = {
        requestId,
        providerId: request.provider.id,
        providerUser,
        points: samplePath(route.path, steps),
        next: 0,
        autoStatus,
        busy: false,
      };
      this.runs.set(requestId, run);
      // "void": the tick handles its own errors (see tick)
      const timer = setInterval(() => void this.tick(run), DEMO_TICK_MS);
      this.schedulerRegistry.addInterval(this.timerName(requestId), timer);

      const seconds = (steps * DEMO_TICK_MS) / 1000;
      this.logger.log(
        `Demo simulation of ${requestId} started by ${user.name}: ${steps} points, ${seconds} s`,
      );
      return {
        requestId,
        running: true,
        steps,
        intervalMs: DEMO_TICK_MS,
        expectedSeconds: seconds,
        routeDistanceKm: route.routeDistanceKm,
        routeDurationMinutes: route.routeDurationMinutes,
        source: route.source,
        autoStatus,
        message: `Demo started: ${request.provider.user.name} drives ${route.routeDistanceKm ?? routeKm.toFixed(2)} km in about ${seconds} seconds.`,
      };
    } finally {
      this.starting.delete(requestId);
    }
  }

  // ---------- DELETE /api/requests/:id/demo/simulate ----------

  async stop(user: AuthUser, requestId: string) {
    const request = await this.liveTracking.loadForViewer(user, requestId);
    await this.assertMayControl(user, request);
    const stopped = this.finish(requestId, `stopped by ${user.name}`);
    return {
      requestId,
      running: false,
      stopped,
      message: stopped
        ? 'Demo simulation stopped.'
        : 'No demo simulation was running for this request.',
    };
  }

  // ---------- One tick: move to the next point ----------

  private async tick(run: SimulationRun) {
    if (run.busy) return; // the last tick has not finished yet
    run.busy = true;
    try {
      const request = await this.liveTracking.load(run.requestId);
      // Cancelled meanwhile, or not this provider's job any more: stop
      if (
        request.providerId !== run.providerId ||
        !JOB_STATUSES.includes(request.status)
      ) {
        this.finish(run.requestId, `the job is ${request.status}`);
        return;
      }

      const point = run.points[run.next];
      run.next += 1;
      await this.liveTracking.moveProvider(request, point, {
        heading: point.heading,
        simulated: true,
        demo: { step: run.next, steps: run.points.length },
      });

      if (run.next >= run.points.length) {
        this.finish(run.requestId, 'arrived');
        // Like the rider pressing "I have arrived"
        if (run.autoStatus && request.status === RequestStatus.ON_THE_WAY) {
          await this.providerJobs.updateStatus(
            run.providerUser,
            run.requestId,
            { status: RequestStatus.ARRIVED },
          );
        }
      }
    } catch (error) {
      // A timer callback has nobody to throw to: log it and stop
      this.logger.warn(
        `Demo simulation of ${run.requestId} stopped: ${(error as Error).message}`,
      );
      this.finish(run.requestId, 'error');
    } finally {
      run.busy = false;
    }
  }

  // ---------- Helpers ----------

  // Stops the timer and forgets the run. false = nothing was running.
  private finish(requestId: string, why: string): boolean {
    if (!this.runs.delete(requestId)) return false;
    const name = this.timerName(requestId);
    if (this.schedulerRegistry.doesExist('interval', name)) {
      this.schedulerRegistry.deleteInterval(name); // clearInterval + forget
    }
    this.logger.log(`Demo simulation of ${requestId} finished (${why})`);
    return true;
  }

  // ADMIN always; with DEMO_MODE=true also the customer and the provider
  // of THIS request
  private async mayControl(
    user: AuthUser,
    request: ServiceRequest,
  ): Promise<boolean> {
    if (user.role === Role.ADMIN) return true;
    if (!this.demoMode) return false;
    if (user.role === Role.CUSTOMER) return request.customerId === user.id;
    if (user.role === Role.PROVIDER) {
      const provider = await this.providersService.findByUser(user.id);
      return Boolean(provider) && provider?.id === request.providerId;
    }
    return false;
  }

  private async assertMayControl(user: AuthUser, request: ServiceRequest) {
    if (await this.mayControl(user, request)) return;
    throw new ForbiddenException(
      this.demoMode
        ? "Only an admin, or this request's customer or provider, can run its demo simulation"
        : 'The demo simulation is for admins. Set DEMO_MODE=true in backend/.env to let the customer and the provider start it too.',
    );
  }

  private timerName(requestId: string) {
    return `demo-simulation-${requestId}`;
  }

  // App shutting down (or a test closing it): stop every timer.
  // (Deleting the current entry while looping over a Map is safe in JS.)
  onModuleDestroy() {
    for (const requestId of this.runs.keys()) {
      this.finish(requestId, 'the app is stopping');
    }
  }
}
