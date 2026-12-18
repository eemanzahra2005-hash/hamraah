// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 9: LiveTrackingService with mocked repositories (no database, no
// internet). Checks who may send a position, what is saved and broadcast,
// and how the distance / ETA left is worked out from the saved route.
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { RequestStatus, Role } from '../common/enums';
import { GeoService } from '../geo/geo.service';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { HaversineRoutingService } from '../routing/haversine-routing.service';
import type { RoutePath } from '../routing/routing-service.interface';
import { ServiceRequest } from './entities/service-request.entity';
import { LiveTrackingService } from './live-tracking.service';

const usmanUser: AuthUser = {
  id: 'u-usman',
  name: 'Usman Ghani',
  email: 'usman@hamraah.pk',
  role: Role.PROVIDER,
};
const bilalUser: AuthUser = { ...usmanUser, id: 'u-bilal', name: 'Bilal' };
const customer: AuthUser = {
  id: 'u-ayesha',
  name: 'Ayesha Khan',
  email: 'ayesha@hamraah.pk',
  role: Role.CUSTOMER,
};

// The customer waits in F-6; Usman starts 2 km south of her (straight road)
const customerSpot = { lat: 33.72, lng: 73.05 };
const start = { lat: 33.7, lng: 73.05 };

// A route of 3 points going north; OSRM says 2.4 km and 6 minutes
const osrmRoute: RoutePath = {
  distanceKm: 2.4,
  durationMinutes: 6,
  source: 'osrm',
  path: [
    [33.7, 73.05],
    [33.71, 73.05],
    [33.72, 73.05],
  ],
};

function makeRequest(overrides: Partial<ServiceRequest> = {}): ServiceRequest {
  return {
    id: 'r1',
    status: RequestStatus.ON_THE_WAY,
    customerId: customer.id,
    providerId: 'p-usman',
    partnerId: null,
    lat: customerSpot.lat,
    lng: customerSpot.lng,
    providerLat: null,
    providerLng: null,
    providerHeading: null,
    providerLocationAt: null,
    provider: {
      id: 'p-usman',
      currentLat: start.lat,
      currentLng: start.lng,
      user: { id: usmanUser.id, name: usmanUser.name },
    },
    ...overrides,
  } as unknown as ServiceRequest;
}

function setup(request: ServiceRequest | null = makeRequest()) {
  const requestsRepo = { findOne: jest.fn().mockResolvedValue(request) };
  const manager = { update: jest.fn() };
  const dataSource = {
    transaction: jest.fn((work: (m: typeof manager) => Promise<unknown>) =>
      work(manager),
    ),
  };
  const providersService = {
    findByUser: jest.fn((userId: string) =>
      Promise.resolve(
        userId === usmanUser.id
          ? { id: 'p-usman' }
          : userId === bilalUser.id
            ? { id: 'p-bilal' }
            : null,
      ),
    ),
  };
  const requestsService = {
    viewerFor: jest.fn().mockResolvedValue('CUSTOMER'),
  };
  const liveUpdates = { providerTracked: jest.fn() };
  const routing = {
    routeBetween: jest.fn().mockResolvedValue(osrmRoute),
    routesTo: jest.fn(),
  };
  const service = new LiveTrackingService(
    requestsRepo as never,
    dataSource as never,
    providersService as never,
    requestsService as never,
    liveUpdates as never,
    routing as never,
    new HaversineRoutingService(new GeoService()),
  );
  return {
    service,
    manager,
    dataSource,
    liveUpdates,
    routing,
    requestsService,
  };
}

describe('LiveTrackingService', () => {
  describe('updateFromProvider (PATCH /requests/:id/location)', () => {
    it('403 for a provider who is NOT assigned to the job: nothing saved or sent', async () => {
      const { service, dataSource, liveUpdates } = setup();
      await expect(
        service.updateFromProvider(bilalUser, 'r1', { lat: 33.71, lng: 73.05 }),
      ).rejects.toThrow(ForbiddenException);
      expect(dataSource.transaction).not.toHaveBeenCalled();
      expect(liveUpdates.providerTracked).not.toHaveBeenCalled();
    });

    it('409 once the job is finished', async () => {
      const { service } = setup(
        makeRequest({ status: RequestStatus.COMPLETED }),
      );
      await expect(
        service.updateFromProvider(usmanUser, 'r1', { lat: 33.71, lng: 73.05 }),
      ).rejects.toThrow(ConflictException);
    });

    it('404 for an unknown request', async () => {
      const { service } = setup(null);
      await expect(
        service.updateFromProvider(usmanUser, 'nope', {
          lat: 33.71,
          lng: 73.05,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('saves the request AND the profile in one transaction, then broadcasts', async () => {
      const { service, manager, liveUpdates } = setup(
        makeRequest({ providerLat: start.lat, providerLng: start.lng }),
      );

      const event = await service.updateFromProvider(usmanUser, 'r1', {
        lat: 33.71,
        lng: 73.05,
      });

      expect(manager.update).toHaveBeenCalledWith(
        ServiceRequest,
        'r1',
        expect.objectContaining({
          providerLat: 33.71,
          providerLng: 73.05,
          providerHeading: 0, // moved north from the last position
          providerLocationAt: expect.any(Date),
        }),
      );
      expect(manager.update).toHaveBeenCalledWith(ProviderProfile, 'p-usman', {
        currentLat: 33.71,
        currentLng: 73.05,
      });
      expect(liveUpdates.providerTracked).toHaveBeenCalledWith(event);
      // No route saved yet: the offline estimate (1.11 km x 1.3, 30 km/h)
      expect(event).toMatchObject({
        requestId: 'r1',
        providerId: 'p-usman',
        heading: 0,
        distanceKm: 1.45,
        etaMinutes: 3,
        nearby: false,
        pathIndex: null,
        source: 'haversine',
        simulated: false,
      });
    });

    it('a heading sent by the phone wins over the worked-out one', async () => {
      const { service } = setup(
        makeRequest({ providerLat: start.lat, providerLng: start.lng }),
      );
      const event = await service.updateFromProvider(usmanUser, 'r1', {
        lat: 33.71,
        lng: 73.05,
        heading: 45,
      });
      expect(event.heading).toBe(45);
    });

    it('a tiny move (GPS noise) keeps the last heading', async () => {
      const { service } = setup(
        makeRequest({
          providerLat: 33.71,
          providerLng: 73.05,
          providerHeading: 270,
        }),
      );
      const event = await service.updateFromProvider(usmanUser, 'r1', {
        lat: 33.71001, // ~1 m
        lng: 73.05,
      });
      expect(event.heading).toBe(270);
    });
  });

  describe('routeFor (GET /requests/:id/route) and what is left', () => {
    it('plans the route ONCE with ROUTING_SERVICE, then reuses it', async () => {
      const { service, routing } = setup();
      const request = makeRequest();

      const first = await service.routeFor(request);
      await service.routeFor(request);

      expect(routing.routeBetween).toHaveBeenCalledTimes(1);
      expect(routing.routeBetween).toHaveBeenCalledWith(
        { lat: start.lat, lng: start.lng, heading: null, at: null },
        customerSpot,
      );
      expect(first).toMatchObject({
        requestId: 'r1',
        status: RequestStatus.ON_THE_WAY,
        customer: customerSpot,
        path: osrmRoute.path,
        routeDistanceKm: 2.4,
        routeDurationMinutes: 6,
        distanceKm: 2.4, // at the start: the whole route
        etaMinutes: 6,
        pathIndex: 0,
        source: 'osrm',
      });
    });

    it('3/4 along the route: 1/4 of the OSRM distance and time are left', async () => {
      const { service } = setup();
      const request = makeRequest();
      await service.routeFor(request); // saves the route

      const event = await service.moveProvider(request, {
        lat: 33.715,
        lng: 73.05,
      });
      expect(event).toMatchObject({
        distanceKm: 0.6, // 2.4 km x 1/4
        etaMinutes: 2, // 6 min x 1/4 = 1.5, rounded up
        pathIndex: 1, // on the second segment
        source: 'osrm',
      });
    });

    it('nearby under 300 m, and 0 min in the last 50 m', async () => {
      const { service } = setup();
      const request = makeRequest();
      await service.routeFor(request);

      const close = await service.moveProvider(request, {
        lat: 33.7175, // ~280 m before the customer
        lng: 73.05,
      });
      expect(close.nearby).toBe(true);
      expect(close.etaMinutes).toBeGreaterThan(0);

      const there = await service.moveProvider(request, customerSpot);
      expect(there).toMatchObject({ distanceKm: 0, etaMinutes: 0 });
    });

    it('off the route (> 150 m): Haversine now, and a NEW route next time', async () => {
      const { service, routing } = setup();
      const request = makeRequest();
      await service.routeFor(request);

      // ~400 m east of the road
      const event = await service.moveProvider(request, {
        lat: 33.71,
        lng: 73.0543,
      });
      expect(event).toMatchObject({ pathIndex: null, source: 'haversine' });

      await service.routeFor(request);
      expect(routing.routeBetween).toHaveBeenCalledTimes(2);
    });

    it('ARRIVED: no line to draw, 0 km and 0 min', async () => {
      const { service, routing } = setup(
        makeRequest({ status: RequestStatus.ARRIVED }),
      );
      const route = await service.routeFor(
        makeRequest({ status: RequestStatus.ARRIVED }),
      );
      expect(routing.routeBetween).not.toHaveBeenCalled();
      expect(route).toMatchObject({
        path: [],
        distanceKm: 0,
        etaMinutes: 0,
        nearby: true,
      });
    });

    it('409 before a provider accepted, and after the trip ended', async () => {
      const { service } = setup();
      await expect(
        service.routeFor(
          makeRequest({ status: RequestStatus.SEARCHING, providerId: null }),
        ),
      ).rejects.toThrow('No provider has accepted this request yet');
      await expect(
        service.routeFor(makeRequest({ status: RequestStatus.COMPLETED })),
      ).rejects.toThrow('This trip has ended (COMPLETED)');
    });

    it('409 when the provider has no position at all', async () => {
      const { service } = setup();
      const request = makeRequest({
        provider: { id: 'p-usman', currentLat: null, currentLng: null },
      } as Partial<ServiceRequest>);
      await expect(service.routeFor(request)).rejects.toThrow(
        'The provider has not shared a location yet',
      );
    });

    it('routeForViewer uses the GET /requests/:id access rule (403 passes through)', async () => {
      const { service, requestsService } = setup();
      requestsService.viewerFor.mockRejectedValueOnce(
        new ForbiddenException('Not yours'),
      );
      await expect(service.routeForViewer(customer, 'r1')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });
});
