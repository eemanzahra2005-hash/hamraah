// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable } from '@nestjs/common';
import { GeoPoint, GeoService } from '../geo/geo.service';
import { CITY_SPEED_KMH, ROAD_FACTOR } from './routing.constants';
import {
  RouteEstimate,
  RoutePath,
  RoutingService,
} from './routing-service.interface';

const round2 = (value: number) => Math.round(value * 100) / 100;

// Minutes to drive this far at city speed, rounded UP, at least 1 minute
export function etaMinutesFor(distanceKm: number, speedKmh = CITY_SPEED_KMH) {
  return Math.max(1, Math.ceil((distanceKm / speedKmh) * 60));
}

// Offline estimate, no internet needed: straight-line Haversine distance
// x 1.3 for the bends of real roads, driven at 30 km/h.
// Used when ROUTING_PROVIDER=haversine, and as OSRM's fallback.
@Injectable()
export class HaversineRoutingService implements RoutingService {
  constructor(private readonly geoService: GeoService) {}

  estimate(from: GeoPoint, to: GeoPoint): RouteEstimate {
    const roadKm = this.geoService.distanceKm(from, to) * ROAD_FACTOR;
    return {
      distanceKm: round2(roadKm),
      durationMinutes: etaMinutesFor(roadKm),
      source: 'haversine',
    };
  }

  routesTo(origins: GeoPoint[], destination: GeoPoint) {
    return Promise.resolve(
      origins.map((origin) => this.estimate(origin, destination)),
    );
  }

  // Day 9: without road data the "route" is the straight line itself:
  // two points, start and end. The map still shows where help is coming
  // from, and the demo simulation still has a line to move along.
  routeBetween(from: GeoPoint, to: GeoPoint): Promise<RoutePath> {
    return Promise.resolve({
      ...this.estimate(from, to),
      path: [
        [from.lat, from.lng],
        [to.lat, to.lng],
      ],
    });
  }
}
