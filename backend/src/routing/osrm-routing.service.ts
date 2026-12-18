// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable, Logger } from '@nestjs/common';
import { GeoPoint } from '../geo/geo.service';
import { HaversineRoutingService } from './haversine-routing.service';
import { OSRM_BASE_URL, OSRM_TIMEOUT_MS } from './routing.constants';
import {
  LatLngTuple,
  RouteEstimate,
  RoutePath,
  RoutingService,
} from './routing-service.interface';

// The part of OSRM's "table" answer we use. With N sources and 1
// destination, both matrices are N rows x 1 column; null = no road route.
interface OsrmTableResponse {
  code: string; // "Ok" on success
  distances?: (number | null)[][]; // metres
  durations?: (number | null)[][]; // seconds
}

// Day 9: the part of OSRM's "route" answer we use. With
// geometries=geojson the road shape is a GeoJSON LineString, whose
// coordinates are [longitude, latitude] pairs.
interface OsrmRouteResponse {
  code: string;
  routes?: {
    distance: number; // metres
    duration: number; // seconds
    geometry?: { type: string; coordinates: [number, number][] };
  }[];
}

const round2 = (value: number) => Math.round(value * 100) / 100;

// Real road distance and driving time from the public OSRM server.
// If OSRM is slow (timeout), down, rate-limited or answers with an error,
// we do NOT fail the customer's request: the injected HaversineRoutingService
// gives an estimate instead. (Dependency injection: Nest passes it in.)
@Injectable()
export class OsrmRoutingService implements RoutingService {
  private readonly logger = new Logger(OsrmRoutingService.name);

  constructor(private readonly fallback: HaversineRoutingService) {}

  async routesTo(
    origins: GeoPoint[],
    destination: GeoPoint,
  ): Promise<RouteEstimate[]> {
    if (origins.length === 0) return [];
    try {
      const routes = await this.fetchTable(origins, destination);
      // OSRM may find no road for one point (e.g. a pin inside a park):
      // only that one uses the estimate
      return routes.map(
        (route, i) => route ?? this.fallback.estimate(origins[i], destination),
      );
    } catch (error) {
      this.logger.warn(
        `OSRM failed (${(error as Error).message}), using the Haversine estimate`,
      );
      return this.fallback.routesTo(origins, destination);
    }
  }

  // Day 9: the road line from the provider to the customer, for the live
  // map. Same rule as routesTo(): any OSRM problem falls back to Haversine
  // (a straight line), so the map never stays empty.
  async routeBetween(from: GeoPoint, to: GeoPoint): Promise<RoutePath> {
    try {
      return await this.fetchRoute(from, to);
    } catch (error) {
      this.logger.warn(
        `OSRM route failed (${(error as Error).message}), drawing a straight line`,
      );
      return this.fallback.routeBetween(from, to);
    }
  }

  // GET /route/v1/driving/{from};{to}?overview=full&geometries=geojson
  // overview=full = every point of the road (not a simplified line)
  private async fetchRoute(from: GeoPoint, to: GeoPoint): Promise<RoutePath> {
    const url =
      `${OSRM_BASE_URL}/route/v1/driving/` +
      `${from.lng},${from.lat};${to.lng},${to.lat}` +
      '?overview=full&geometries=geojson';
    const response = await fetch(url, {
      signal: AbortSignal.timeout(OSRM_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const body = (await response.json()) as OsrmRouteResponse;
    const route = body.routes?.[0];
    const coordinates = route?.geometry?.coordinates;
    if (body.code !== 'Ok' || !route || !coordinates?.length) {
      throw new Error(`OSRM answered "${body.code}"`);
    }
    return {
      distanceKm: round2(route.distance / 1000),
      durationMinutes: Math.max(1, Math.ceil(route.duration / 60)),
      source: 'osrm',
      // GeoJSON [lng, lat] -> Leaflet [lat, lng]
      path: coordinates.map(([lng, lat]): LatLngTuple => [lat, lng]),
    };
  }

  // GET /table/v1/driving/{dest};{origin1};{origin2}...
  //     ?sources=1;2...&destinations=0&annotations=duration,distance
  private async fetchTable(
    origins: GeoPoint[],
    destination: GeoPoint,
  ): Promise<(RouteEstimate | null)[]> {
    // OSRM wants "longitude,latitude" (x,y): the OPPOSITE of lat,lng
    const points = [destination, ...origins]
      .map((point) => `${point.lng},${point.lat}`)
      .join(';');
    const sources = origins.map((_, i) => i + 1).join(';');
    const url =
      `${OSRM_BASE_URL}/table/v1/driving/${points}` +
      `?sources=${sources}&destinations=0&annotations=duration,distance`;

    // fetch is built into Node 18+. AbortSignal.timeout() cancels the
    // request after OSRM_TIMEOUT_MS, which throws and triggers the fallback.
    const response = await fetch(url, {
      signal: AbortSignal.timeout(OSRM_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const body = (await response.json()) as OsrmTableResponse;
    if (body.code !== 'Ok' || !body.distances || !body.durations) {
      throw new Error(`OSRM answered "${body.code}"`);
    }

    return origins.map((_, i) => {
      const metres = body.distances?.[i]?.[0];
      const seconds = body.durations?.[i]?.[0];
      if (typeof metres !== 'number' || typeof seconds !== 'number') {
        return null;
      }
      return {
        distanceKm: round2(metres / 1000),
        durationMinutes: Math.max(1, Math.ceil(seconds / 60)),
        source: 'osrm',
      };
    });
  }
}
