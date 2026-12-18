// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { RequestStatus } from '../common/enums';
import { GeoPoint, haversineKm } from '../geo/geo.service';
import {
  LiveUpdatesService,
  TrackingEvent,
} from '../notifications/live-updates.service';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { ProvidersService } from '../providers/providers.service';
import { HaversineRoutingService } from '../routing/haversine-routing.service';
import { ROUTING_SERVICE } from '../routing/routing.constants';
import type {
  RoutePath,
  RoutingService,
} from '../routing/routing-service.interface';
import { TrackLocationDto, TrackingRouteDto } from './dto/tracking.dto';
import { ServiceRequest } from './entities/service-request.entity';
import { FINAL_STATUSES, JOB_STATUSES } from './request-state-machine';
import { providerPositionOf } from './request-view';
import { RequestsService } from './requests.service';
import { bearingDegrees, pathLengthKm, progressOnPath } from './route-math';

// "Provider is nearby" banner: closer than 300 m (straight line)
export const NEARBY_KM = 0.3;
// More than 150 m from the route line = the provider took another road,
// so the next GET /route asks the routing service for a new route
export const OFF_ROUTE_KM = 0.15;
// Moves shorter than 5 m are GPS noise: keep the last heading
export const MIN_MOVE_FOR_HEADING_KM = 0.005;
// A planned route is kept in memory for at most 2 hours
const ROUTE_TTL_MS = 2 * 60 * 60 * 1000;

// The provider is DRIVING to the customer in these statuses. At ARRIVED
// and IN_PROGRESS they are at the car: no route, ETA 0.
export const DRIVING_STATUSES: readonly RequestStatus[] = [
  RequestStatus.ACCEPTED,
  RequestStatus.ON_THE_WAY,
];

// What is left of the trip
export type Remaining = Pick<
  TrackingEvent,
  'distanceKm' | 'etaMinutes' | 'nearby' | 'pathIndex' | 'source'
>;

// A route planned by ROUTING_SERVICE, kept for one request
interface SavedRoute extends RoutePath {
  lengthKm: number; // length of the drawn line (for "how much is left")
  savedAt: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

// Day 9: LIVE TRACKING. Three jobs:
// 1. Save a new position of the assigned provider ON the request (and on
//    the provider profile) in one transaction, then broadcast it to the
//    request room ("provider:location") with the distance and ETA left.
// 2. Plan the route provider -> customer with ROUTING_SERVICE (OSRM, or the
//    Haversine straight line when OSRM fails) for the map's blue line.
// 3. Work out "how much is left" on every update WITHOUT asking OSRM again:
//    the position is placed on the saved route line (route-math.ts), and
//    the part still ahead gives the distance and the ETA. OSRM is asked
//    only for the first route and when the provider leaves the route.
//
// The routes are kept in memory (a Map), which is enough for one server.
// With several servers they would go to a shared cache such as Redis.
@Injectable()
export class LiveTrackingService {
  private readonly routes = new Map<string, SavedRoute>();

  constructor(
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
    private readonly dataSource: DataSource,
    private readonly providersService: ProvidersService,
    private readonly requestsService: RequestsService, // who may see a request
    private readonly liveUpdates: LiveUpdatesService,
    // The interface through its token (OSRM or Haversine, chosen in .env)
    @Inject(ROUTING_SERVICE) private readonly routing: RoutingService,
    // Always the offline estimate: for updates when no route is saved
    private readonly haversine: HaversineRoutingService,
  ) {}

  // ---------- Loading ----------

  // The request with its provider (and the provider's user, whose name and
  // id the demo simulation needs)
  async load(requestId: string): Promise<ServiceRequest> {
    const request = await this.requestsRepo.findOne({
      where: { id: requestId },
      relations: { provider: { user: true } },
    });
    if (!request) throw new NotFoundException('Request not found');
    return request;
  }

  // The same access rule as GET /api/requests/:id (403 for strangers)
  async loadForViewer(user: AuthUser, requestId: string) {
    const request = await this.load(requestId);
    await this.requestsService.viewerFor(request, user);
    return request;
  }

  // ---------- 1. PATCH /api/requests/:id/location (PROVIDER) ----------

  async updateFromProvider(
    user: AuthUser,
    requestId: string,
    dto: TrackLocationDto,
  ): Promise<TrackingEvent> {
    const request = await this.load(requestId);
    // Only the provider ASSIGNED to this job. Another provider who knows
    // (or guesses) the request id must not move this customer's map.
    const provider = await this.providersService.findByUser(user.id);
    if (!provider || request.providerId !== provider.id) {
      throw new ForbiddenException(
        'Only the provider assigned to this job can share its location',
      );
    }
    if (!JOB_STATUSES.includes(request.status)) {
      throw new ConflictException(
        `This job is ${request.status}: live tracking runs from ACCEPTED to IN_PROGRESS`,
      );
    }
    return this.moveProvider(
      request,
      { lat: dto.lat, lng: dto.lng },
      { heading: dto.heading },
    );
  }

  // Shared by the endpoint above and the demo simulation, so a simulated
  // drive goes through EXACTLY the same code as a real phone.
  async moveProvider(
    request: ServiceRequest,
    point: GeoPoint,
    options: {
      heading?: number | null;
      simulated?: boolean;
      demo?: { step: number; steps: number };
    } = {},
  ): Promise<TrackingEvent> {
    const providerId = request.providerId as string;
    const heading = options.heading ?? this.headingTowards(request, point);
    const at = new Date();

    // ONE transaction: the request and the profile are both saved, or
    // neither is. The profile keeps the provider findable by
    // GET /providers/nearby after the job.
    await this.dataSource.transaction(async (manager) => {
      await manager.update(ServiceRequest, request.id, {
        providerLat: point.lat,
        providerLng: point.lng,
        providerHeading: heading,
        providerLocationAt: at,
      });
      await manager.update(ProviderProfile, providerId, {
        currentLat: point.lat,
        currentLng: point.lng,
      });
    });
    Object.assign(request, {
      providerLat: point.lat,
      providerLng: point.lng,
      providerHeading: heading,
      providerLocationAt: at,
    });

    const event: TrackingEvent = {
      requestId: request.id,
      providerId,
      lat: point.lat,
      lng: point.lng,
      heading,
      at,
      ...this.remaining(request, point),
      simulated: options.simulated ?? false,
      ...(options.demo ? { demo: options.demo } : {}),
    };
    // AFTER the commit (like every live update): nobody hears about a
    // position that was not saved
    this.liveUpdates.providerTracked(event);
    return event;
  }

  // The phone did not send a heading: the direction from the last saved
  // position to the new one (unless it barely moved: GPS noise)
  private headingTowards(
    request: ServiceRequest,
    point: GeoPoint,
  ): number | null {
    if (request.providerLat === null || request.providerLng === null) {
      return request.providerHeading;
    }
    const last = { lat: request.providerLat, lng: request.providerLng };
    return haversineKm(last, point) >= MIN_MOVE_FOR_HEADING_KM
      ? bearingDegrees(last, point)
      : request.providerHeading;
  }

  // ---------- 2. GET /api/requests/:id/route ----------

  async routeForViewer(
    user: AuthUser,
    requestId: string,
  ): Promise<TrackingRouteDto> {
    return this.routeFor(await this.loadForViewer(user, requestId));
  }

  // Also used by the public share page and the demo simulation
  async routeFor(request: ServiceRequest): Promise<TrackingRouteDto> {
    this.assertTracking(request);
    const position = providerPositionOf(request);
    if (!position) {
      throw new ConflictException('The provider has not shared a location yet');
    }

    let route: SavedRoute | null = null;
    if (DRIVING_STATUSES.includes(request.status)) {
      route = this.savedRoute(request.id);
      const progress = route && progressOnPath(route.path, position);
      // No route yet, or the provider has left it: plan a new one
      if (!route || !progress || progress.offRouteKm > OFF_ROUTE_KM) {
        route = await this.planRoute(request, position);
      }
    } else {
      this.forget(request.id); // ARRIVED / IN_PROGRESS: nothing to drive
    }

    return {
      requestId: request.id,
      status: request.status,
      customer: { lat: request.lat, lng: request.lng },
      provider: position,
      path: route?.path ?? [],
      routeDistanceKm: route?.distanceKm ?? null,
      routeDurationMinutes: route?.durationMinutes ?? null,
      ...this.remaining(request, position),
    };
  }

  // Forget the saved route (the job ended, or a demo starts again)
  forget(requestId: string) {
    this.routes.delete(requestId);
  }

  // ---------- 3. How much is left ----------

  // Distance and ETA from `position` to the customer.
  // With a saved route: the FRACTION of the route line still ahead x the
  // route's distance and duration (OSRM: real road km and minutes).
  // Without one (or off the route): the offline Haversine estimate.
  remaining(request: ServiceRequest, position: GeoPoint): Remaining {
    const customer = { lat: request.lat, lng: request.lng };
    const nearby = haversineKm(position, customer) <= NEARBY_KM;
    if (!DRIVING_STATUSES.includes(request.status)) {
      // ARRIVED / IN_PROGRESS: the provider is at the car
      return {
        distanceKm: 0,
        etaMinutes: 0,
        nearby: true,
        pathIndex: null,
        source: null,
      };
    }

    const route = this.savedRoute(request.id);
    if (route) {
      const progress = progressOnPath(route.path, position);
      if (progress && progress.offRouteKm <= OFF_ROUTE_KM) {
        const left =
          route.lengthKm > 0
            ? Math.max(0, 1 - progress.alongKm / route.lengthKm)
            : 0;
        const distanceKm = round2(route.distanceKm * left);
        return {
          distanceKm,
          // "0 min" only in the last 50 m; otherwise at least 1 minute
          etaMinutes:
            distanceKm < 0.05
              ? 0
              : Math.max(1, Math.ceil(route.durationMinutes * left)),
          nearby,
          pathIndex: progress.index,
          source: route.source,
        };
      }
      this.forget(request.id); // off the route: plan a new one next time
    }

    const estimate = this.haversine.estimate(position, customer);
    return {
      distanceKm: estimate.distanceKm,
      etaMinutes: estimate.durationMinutes,
      nearby,
      pathIndex: null,
      source: estimate.source,
    };
  }

  // ---------- Helpers ----------

  // 409 when there is nothing to track
  private assertTracking(request: ServiceRequest) {
    if (request.providerId && JOB_STATUSES.includes(request.status)) return;
    this.forget(request.id);
    throw new ConflictException(
      FINAL_STATUSES.includes(request.status)
        ? `This trip has ended (${request.status})`
        : 'No provider has accepted this request yet',
    );
  }

  private async planRoute(
    request: ServiceRequest,
    from: GeoPoint,
  ): Promise<SavedRoute> {
    const route = await this.routing.routeBetween(from, {
      lat: request.lat,
      lng: request.lng,
    });
    const saved: SavedRoute = {
      ...route,
      lengthKm: pathLengthKm(route.path),
      savedAt: Date.now(),
    };
    this.forgetOldRoutes();
    this.routes.set(request.id, saved);
    return saved;
  }

  private savedRoute(requestId: string): SavedRoute | null {
    const route = this.routes.get(requestId);
    if (!route) return null;
    if (Date.now() - route.savedAt > ROUTE_TTL_MS) {
      this.forget(requestId);
      return null;
    }
    return route;
  }

  // Jobs that ended without anyone asking again would stay in the Map
  // forever (a memory leak), so old entries are removed on every new route
  private forgetOldRoutes() {
    const now = Date.now();
    for (const [requestId, route] of this.routes) {
      if (now - route.savedAt > ROUTE_TTL_MS) this.routes.delete(requestId);
    }
  }
}
