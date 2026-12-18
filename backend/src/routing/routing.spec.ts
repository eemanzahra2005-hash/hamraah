// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 4 unit tests for routing. The internet is never used: global fetch is
// replaced by a jest mock, so OSRM answers, failures and timeouts are faked.
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { GeoService } from '../geo/geo.service';
import {
  etaMinutesFor,
  HaversineRoutingService,
} from './haversine-routing.service';
import { OsrmRoutingService } from './osrm-routing.service';
import { ROUTING_SERVICE } from './routing.constants';
import { chooseRoutingService, RoutingModule } from './routing.module';
import { RoutingService } from './routing-service.interface';

const blueArea = { lat: 33.7108, lng: 73.0612 }; // PSO Blue Area (the customer)
const usman = { lat: 33.7121, lng: 73.0583 };
const imran = { lat: 33.6689, lng: 73.0752 };
const saddar = { lat: 33.5972, lng: 73.0538 };

// A fake fetch Response
const okResponse = (body: unknown) =>
  ({ ok: true, status: 200, json: () => Promise.resolve(body) }) as Response;

describe('Routing', () => {
  const haversine = new HaversineRoutingService(new GeoService());

  describe('HaversineRoutingService', () => {
    it('is the straight line x 1.3, driven at 30 km/h', () => {
      // Blue Area -> Saddar: 12.65 km straight, 16.45 km "by road", 33 minutes
      expect(haversine.estimate(blueArea, saddar)).toEqual({
        distanceKm: 16.45,
        durationMinutes: 33,
        source: 'haversine',
      });
    });

    it('gives at least 1 minute, even for the same place', () => {
      expect(haversine.estimate(blueArea, blueArea)).toEqual({
        distanceKm: 0,
        durationMinutes: 1,
        source: 'haversine',
      });
      expect(etaMinutesFor(15)).toBe(30);
    });
  });

  describe('OsrmRoutingService', () => {
    const osrm = new OsrmRoutingService(haversine);
    let fetchMock: jest.SpyInstance;

    beforeEach(() => {
      fetchMock = jest.spyOn(global, 'fetch');
      // keep the test output clean (the fallback logs a warning)
      jest.spyOn(osrm['logger'], 'warn').mockImplementation(() => undefined);
    });
    afterEach(() => jest.restoreAllMocks());

    it('asks the OSRM table service ONCE for all providers, in lng,lat order', async () => {
      fetchMock.mockResolvedValue(
        okResponse({
          code: 'Ok',
          distances: [[1723], [6426.2]],
          durations: [[171.3], [487.4]],
        }),
      );

      const routes = await osrm.routesTo([usman, imran], blueArea);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const url = String(fetchMock.mock.calls[0][0]);
      // destination first (index 0), then the providers as sources 1 and 2
      expect(url).toContain(
        '/table/v1/driving/73.0612,33.7108;73.0583,33.7121;73.0752,33.6689',
      );
      expect(url).toContain('sources=1;2&destinations=0');
      expect(routes).toEqual([
        { distanceKm: 1.72, durationMinutes: 3, source: 'osrm' }, // 1723 m, 171 s
        { distanceKm: 6.43, durationMinutes: 9, source: 'osrm' }, // 6426 m, 487 s
      ]);
    });

    it('falls back to Haversine when the network fails or times out', async () => {
      fetchMock.mockRejectedValue(
        new DOMException('The operation timed out.', 'TimeoutError'),
      );
      const routes = await osrm.routesTo([usman, imran], blueArea);
      expect(routes.map((r) => r.source)).toEqual(['haversine', 'haversine']);
      expect(routes).toEqual(
        await haversine.routesTo([usman, imran], blueArea),
      );
    });

    it('falls back when OSRM answers with an HTTP error (e.g. 429 rate limit)', async () => {
      fetchMock.mockResolvedValue({ ok: false, status: 429 } as Response);
      const [route] = await osrm.routesTo([usman], blueArea);
      expect(route.source).toBe('haversine');
    });

    it('falls back when OSRM says the query is not Ok', async () => {
      fetchMock.mockResolvedValue(okResponse({ code: 'InvalidQuery' }));
      const [route] = await osrm.routesTo([usman], blueArea);
      expect(route.source).toBe('haversine');
    });

    it('uses the estimate only for a point OSRM could not route (null)', async () => {
      fetchMock.mockResolvedValue(
        okResponse({
          code: 'Ok',
          distances: [[1723], [null]],
          durations: [[171.3], [null]],
        }),
      );
      const routes = await osrm.routesTo([usman, imran], blueArea);
      expect(routes.map((r) => r.source)).toEqual(['osrm', 'haversine']);
    });

    it('does not call OSRM when there is nobody to route', async () => {
      expect(await osrm.routesTo([], blueArea)).toEqual([]);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    // ---------- Day 9: routeBetween (the line on the live map) ----------

    it('routeBetween: asks the OSRM route service and turns GeoJSON [lng, lat] into [lat, lng]', async () => {
      fetchMock.mockResolvedValue(
        okResponse({
          code: 'Ok',
          routes: [
            {
              distance: 1723,
              duration: 171.3,
              geometry: {
                type: 'LineString',
                coordinates: [
                  [73.0583, 33.7121],
                  [73.0597, 33.7115],
                  [73.0612, 33.7108],
                ],
              },
            },
          ],
        }),
      );

      const route = await osrm.routeBetween(usman, blueArea);

      const url = String(fetchMock.mock.calls[0][0]);
      expect(url).toContain(
        '/route/v1/driving/73.0583,33.7121;73.0612,33.7108',
      );
      expect(url).toContain('overview=full&geometries=geojson');
      expect(route).toEqual({
        distanceKm: 1.72,
        durationMinutes: 3,
        source: 'osrm',
        path: [
          [33.7121, 73.0583],
          [33.7115, 73.0597],
          [33.7108, 73.0612],
        ],
      });
    });

    it('routeBetween: falls back to a straight Haversine line when OSRM fails', async () => {
      fetchMock.mockRejectedValue(new Error('getaddrinfo ENOTFOUND'));
      const route = await osrm.routeBetween(usman, blueArea);
      expect(route.source).toBe('haversine');
      expect(route.path).toEqual([
        [usman.lat, usman.lng],
        [blueArea.lat, blueArea.lng],
      ]);
    });

    it('routeBetween: an answer without a road line also falls back', async () => {
      fetchMock.mockResolvedValue(okResponse({ code: 'NoRoute', routes: [] }));
      expect((await osrm.routeBetween(usman, blueArea)).source).toBe(
        'haversine',
      );
    });
  });

  describe('HaversineRoutingService.routeBetween (Day 9)', () => {
    it('is the estimate plus a 2-point straight line', async () => {
      const route = await haversine.routeBetween(blueArea, saddar);
      expect(route).toEqual({
        distanceKm: 16.45,
        durationMinutes: 33,
        source: 'haversine',
        path: [
          [blueArea.lat, blueArea.lng],
          [saddar.lat, saddar.lng],
        ],
      });
    });
  });

  describe('choosing the implementation (useFactory)', () => {
    const osrm = new OsrmRoutingService(haversine);

    it('uses OSRM by default and when ROUTING_PROVIDER=osrm', () => {
      expect(chooseRoutingService(undefined, osrm, haversine)).toBe(osrm);
      expect(chooseRoutingService('osrm', osrm, haversine)).toBe(osrm);
    });

    it('uses Haversine for ROUTING_PROVIDER=haversine (any case)', () => {
      expect(chooseRoutingService(' HAVERSINE ', osrm, haversine)).toBe(
        haversine,
      );
    });

    it('stops the app on an unknown value', () => {
      expect(() => chooseRoutingService('google', osrm, haversine)).toThrow(
        'ROUTING_PROVIDER must be osrm or haversine, not "google"',
      );
    });

    it('RoutingModule provides the chosen class under ROUTING_SERVICE', async () => {
      const moduleRef = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
          RoutingModule,
        ],
      })
        .overrideProvider(ConfigService)
        .useValue({ get: () => 'haversine' })
        .compile();
      const routing = moduleRef.get<RoutingService>(ROUTING_SERVICE);
      expect(routing).toBeInstanceOf(HaversineRoutingService);
    });
  });
});
