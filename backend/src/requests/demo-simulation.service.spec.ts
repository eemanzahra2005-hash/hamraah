// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 9: DemoSimulationService. Jest FAKE TIMERS replace setInterval, so
// "every 2 seconds" is tested instantly (advanceTimersByTimeAsync), and
// SchedulerRegistry is the real class (it only keeps the timers in a Map).
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { RequestStatus, Role } from '../common/enums';
import {
  DEMO_MAX_STEPS,
  DEMO_MIN_STEPS,
  DEMO_TICK_MS,
  DemoSimulationService,
  demoSteps,
} from './demo-simulation.service';
import { ServiceRequest } from './entities/service-request.entity';

const admin: AuthUser = {
  id: 'u-admin',
  name: 'Hamraah Admin',
  email: 'admin@hamraah.pk',
  role: Role.ADMIN,
};
const customer: AuthUser = {
  id: 'u-ayesha',
  name: 'Ayesha Khan',
  email: 'ayesha@hamraah.pk',
  role: Role.CUSTOMER,
};
const otherCustomer: AuthUser = { ...customer, id: 'u-ali', name: 'Ali' };

const makeRequest = (status = RequestStatus.ACCEPTED) =>
  ({
    id: 'r1',
    status,
    customerId: customer.id,
    providerId: 'p-usman',
    provider: {
      id: 'p-usman',
      user: { id: 'u-usman', name: 'Usman Ghani', email: 'usman@hamraah.pk' },
    },
  }) as unknown as ServiceRequest;

// A straight 0.4 km route: 0.4 / 0.05 = 8 steps -> at least 10
const route = {
  path: [
    [33.7, 73.05],
    [33.7036, 73.05],
  ],
  routeDistanceKm: 0.52,
  routeDurationMinutes: 2,
  source: 'osrm',
};

function setup(demoMode = 'false') {
  // The "database row": status steps change it in place
  const current = makeRequest();
  const liveTracking = {
    load: jest.fn(() => Promise.resolve(current)),
    loadForViewer: jest.fn(() => Promise.resolve(current)),
    forget: jest.fn(),
    routeFor: jest.fn().mockResolvedValue(route),
    moveProvider: jest.fn().mockResolvedValue({}),
  };
  const providerJobs = {
    updateStatus: jest.fn(
      (_user: AuthUser, _id: string, dto: { status: RequestStatus }) => {
        current.status = dto.status;
        return Promise.resolve(current);
      },
    ),
  };
  const providersService = { findByUser: jest.fn().mockResolvedValue(null) };
  const registry = new SchedulerRegistry();
  const service = new DemoSimulationService(
    { get: () => demoMode } as never,
    registry,
    liveTracking as never,
    providerJobs as never,
    providersService as never,
  );
  // keep the test output clean (each start / finish is logged)
  jest.spyOn(service['logger'], 'log').mockImplementation(() => undefined);
  jest.spyOn(service['logger'], 'warn').mockImplementation(() => undefined);
  const setStatus = (status: RequestStatus) => {
    current.status = status;
  };
  return { service, liveTracking, providerJobs, registry, setStatus };
}

describe('DemoSimulationService', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('demoSteps: one point per 50 m, but between 10 and 45 points', () => {
    expect(demoSteps(0.1)).toBe(DEMO_MIN_STEPS);
    expect(demoSteps(1)).toBe(20);
    expect(demoSteps(30)).toBe(DEMO_MAX_STEPS);
  });

  describe('who may run it', () => {
    it('DEMO_MODE off: the customer gets 403, the admin may', async () => {
      const { service } = setup('false');
      await expect(service.start(customer, 'r1', {})).rejects.toThrow(
        ForbiddenException,
      );
      expect((await service.info(customer, 'r1')).allowed).toBe(false);
      expect((await service.info(admin, 'r1')).allowed).toBe(true);
    });

    it('DEMO_MODE=true: the request’s own customer may, another customer may not', async () => {
      const { service } = setup('true');
      expect((await service.info(customer, 'r1')).allowed).toBe(true);
      await expect(service.start(otherCustomer, 'r1', {})).rejects.toThrow(
        ForbiddenException,
      );
      service.onModuleDestroy();
    });
  });

  describe('a run', () => {
    it('ON_THE_WAY at the start, one position every 2 s, ARRIVED at the end', async () => {
      const { service, liveTracking, providerJobs, registry } = setup();

      const started = await service.start(admin, 'r1', {});
      expect(started).toMatchObject({
        running: true,
        steps: 10,
        intervalMs: 2000,
      });
      // the status step is taken AS the provider (Usman), not as the admin
      expect(providerJobs.updateStatus).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'u-usman', role: Role.PROVIDER }),
        'r1',
        { status: RequestStatus.ON_THE_WAY },
      );
      expect(registry.getIntervals()).toEqual(['demo-simulation-r1']);

      await jest.advanceTimersByTimeAsync(DEMO_TICK_MS);
      expect(liveTracking.moveProvider).toHaveBeenCalledTimes(1);
      expect(liveTracking.moveProvider).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ lat: expect.any(Number) }),
        expect.objectContaining({
          simulated: true,
          demo: { step: 1, steps: 10 },
        }),
      );

      await jest.advanceTimersByTimeAsync(DEMO_TICK_MS * 9);
      expect(liveTracking.moveProvider).toHaveBeenCalledTimes(10);
      // the last point is the end of the route (the customer)
      const lastPoint = liveTracking.moveProvider.mock.calls[9][1];
      expect(lastPoint).toMatchObject({ lat: 33.7036, lng: 73.05 });
      expect(providerJobs.updateStatus).toHaveBeenLastCalledWith(
        expect.anything(),
        'r1',
        { status: RequestStatus.ARRIVED },
      );
      // finished: the timer is gone, nothing moves any more
      expect(registry.getIntervals()).toEqual([]);
      await jest.advanceTimersByTimeAsync(DEMO_TICK_MS * 3);
      expect(liveTracking.moveProvider).toHaveBeenCalledTimes(10);
    });

    it('autoStatus false: only moves, never changes the status', async () => {
      const { service, providerJobs } = setup();
      await service.start(admin, 'r1', { autoStatus: false });
      await jest.advanceTimersByTimeAsync(DEMO_TICK_MS * 10);
      expect(providerJobs.updateStatus).not.toHaveBeenCalled();
    });

    it('409 when one is already running for the request', async () => {
      const { service } = setup();
      await service.start(admin, 'r1', {});
      await expect(service.start(admin, 'r1', {})).rejects.toThrow(
        ConflictException,
      );
      service.onModuleDestroy();
    });

    it('409 when the provider has already arrived', async () => {
      const { service, setStatus } = setup();
      setStatus(RequestStatus.ARRIVED);
      await expect(service.start(admin, 'r1', {})).rejects.toThrow(
        'The provider is already ARRIVED',
      );
    });

    it('stop() ends it at once', async () => {
      const { service, liveTracking, registry } = setup();
      await service.start(admin, 'r1', {});
      await jest.advanceTimersByTimeAsync(DEMO_TICK_MS * 2);

      expect(await service.stop(admin, 'r1')).toMatchObject({ stopped: true });
      expect(registry.getIntervals()).toEqual([]);
      await jest.advanceTimersByTimeAsync(DEMO_TICK_MS * 5);
      expect(liveTracking.moveProvider).toHaveBeenCalledTimes(2);
      // a second stop has nothing to stop
      expect(await service.stop(admin, 'r1')).toMatchObject({ stopped: false });
    });

    it('the customer cancels during the drive: the simulation stops by itself', async () => {
      const { service, liveTracking, registry, setStatus } = setup();
      await service.start(admin, 'r1', {});
      await jest.advanceTimersByTimeAsync(DEMO_TICK_MS);
      setStatus(RequestStatus.CANCELLED);

      await jest.advanceTimersByTimeAsync(DEMO_TICK_MS * 3);
      expect(liveTracking.moveProvider).toHaveBeenCalledTimes(1);
      expect(registry.getIntervals()).toEqual([]);
    });

    it('onModuleDestroy stops every timer (no timer outlives the app)', async () => {
      const { service, registry } = setup();
      await service.start(admin, 'r1', {});
      service.onModuleDestroy();
      expect(registry.getIntervals()).toEqual([]);
    });
  });
});
