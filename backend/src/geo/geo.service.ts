// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable } from '@nestjs/common';
import { isInServiceArea } from './service-area';

// A point on the map
export interface GeoPoint {
  lat: number;
  lng: number;
}

// An item together with its distance from the search point
export interface WithDistance<T> {
  item: T;
  distanceKm: number;
}

// Mean radius of the Earth used by the Haversine formula
export const EARTH_RADIUS_KM = 6371;

// Straight-line ("as the crow flies") distance between two points in km,
// using the Haversine formula. The Earth is round, so plain Pythagoras on
// latitude/longitude would be wrong: one degree of longitude is shorter
// than one degree of latitude here (about 93 km instead of 111 km).
// Day 9: a plain function as well, so the route maths in
// requests/route-math.ts can use it without an injected service.
export function haversineKm(from: GeoPoint, to: GeoPoint): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);

  // a = sin²(Δlat/2) + cos(lat1) · cos(lat2) · sin²(Δlng/2)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.lat)) *
      Math.cos(toRadians(to.lat)) *
      Math.sin(dLng / 2) ** 2;
  // c = central angle between the points (radians); distance = R · c
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

// Distance maths in one small injectable service, so the providers module
// (and the requests module later) can use it through dependency injection,
// and it can be unit tested on its own (geo.service.spec.ts).
@Injectable()
export class GeoService {
  // The Haversine distance in km (see haversineKm above)
  distanceKm(from: GeoPoint, to: GeoPoint): number {
    return haversineKm(from, to);
  }

  // Inside the Islamabad/Rawalpindi bounding box?
  isInServiceArea(point: GeoPoint): boolean {
    return isInServiceArea(point.lat, point.lng);
  }

  // Adds the distance to every item, drops items farther than maxKm and
  // sorts the rest nearest first. getPoint says where each item is.
  sortByDistance<T>(
    origin: GeoPoint,
    items: T[],
    getPoint: (item: T) => GeoPoint,
    maxKm = Infinity,
  ): WithDistance<T>[] {
    return items
      .map((item) => ({
        item,
        distanceKm: this.distanceKm(origin, getPoint(item)),
      }))
      .filter(({ distanceKm }) => distanceKm <= maxKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }
}
