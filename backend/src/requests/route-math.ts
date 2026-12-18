// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 9: the geometry of live tracking, as PLAIN FUNCTIONS (no database,
// no Nest), so every rule is easy to unit test (route-math.spec.ts).
//
// A route is a list of [lat, lng] points along the road (a "polyline").
// Between two neighbouring points the road is treated as a straight piece
// (a "segment"); OSRM gives a point at every bend, so this is accurate.
import { EARTH_RADIUS_KM, GeoPoint, haversineKm } from '../geo/geo.service';
import type { LatLngTuple } from '../routing/routing-service.interface';

// A position on the route, with the direction of travel there
export interface RoutePoint extends GeoPoint {
  heading: number | null; // 0-360 degrees, 0 = north; null = not moving
}

// Where a position is along the route
export interface PathProgress {
  index: number; // the segment it is on: from path[index] to path[index + 1]
  alongKm: number; // road distance already driven from the start
  offRouteKm: number; // how far the position is from the line
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const round6 = (value: number) => Math.round(value * 1e6) / 1e6; // ~10 cm
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const toPoint = ([lat, lng]: LatLngTuple): GeoPoint => ({ lat, lng });

// Distance from the start of the path to each of its points (km), e.g.
// [0, 0.4, 1.1, 1.7]. The last value is the length of the whole route.
export function cumulativeKm(path: LatLngTuple[]): number[] {
  const result: number[] = [];
  let total = 0;
  path.forEach((point, i) => {
    if (i > 0) total += haversineKm(toPoint(path[i - 1]), toPoint(point));
    result.push(total);
  });
  return result;
}

export function pathLengthKm(path: LatLngTuple[]): number {
  return cumulativeKm(path).at(-1) ?? 0;
}

// Compass direction from one point to another ("initial bearing"):
// 0 = north, 90 = east, 180 = south, 270 = west. The frontend rotates the
// provider's arrow by this angle.
export function bearingDegrees(from: GeoPoint, to: GeoPoint): number {
  const lat1 = toRadians(from.lat);
  const lat2 = toRadians(to.lat);
  const dLng = toRadians(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const degrees = (Math.atan2(y, x) * 180) / Math.PI;
  return Math.round(((degrees + 360) % 360) * 10) / 10; // 1 decimal
}

// Where is `point` on the route? For every segment we find the closest
// spot on it (a "projection"), and keep the closest of all segments.
//
// For the projection, a few km of the city are treated as FLAT: degrees
// are turned into km around the point, on the same round Earth as the
// Haversine formula (1 degree of latitude = 2 x pi x 6371 / 360 = 111.2 km,
// 1 degree of longitude = 111.2 km x cos(latitude)). Over a city that is
// off by centimetres, and it keeps the maths simple: the point is at
// (0, 0) and each segment goes from A to B.
export function progressOnPath(
  path: LatLngTuple[],
  point: GeoPoint,
): PathProgress | null {
  if (path.length === 0) return null;
  if (path.length === 1) {
    return {
      index: 0,
      alongKm: 0,
      offRouteKm: haversineKm(toPoint(path[0]), point),
    };
  }

  const kmPerDegreeLat = (EARTH_RADIUS_KM * Math.PI) / 180;
  const kmPerDegreeLng = kmPerDegreeLat * Math.cos(toRadians(point.lat));
  const xy = ([lat, lng]: LatLngTuple) => ({
    x: (lng - point.lng) * kmPerDegreeLng,
    y: (lat - point.lat) * kmPerDegreeLat,
  });
  const along = cumulativeKm(path);

  let best: PathProgress | null = null;
  for (let i = 0; i < path.length - 1; i++) {
    const a = xy(path[i]);
    const b = xy(path[i + 1]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    // t = how far along A->B the closest spot is (0 = at A, 1 = at B).
    // With the point at (0, 0): t = (P - A) . (B - A) / |B - A|²
    const t =
      lengthSquared === 0
        ? 0
        : clamp(-(a.x * dx + a.y * dy) / lengthSquared, 0, 1);
    const distance = Math.hypot(a.x + t * dx, a.y + t * dy);
    if (!best || distance < best.offRouteKm) {
      best = {
        index: i,
        alongKm: along[i] + t * (along[i + 1] - along[i]),
        offRouteKm: distance,
      };
    }
  }
  return best;
}

// The point `km` kilometres along the route, and the heading of the road
// there. Used by the demo simulation to "drive" the provider.
export function pointAlong(path: LatLngTuple[], km: number): RoutePoint {
  if (path.length === 0) throw new Error('The route has no points');
  const along = cumulativeKm(path);
  const target = clamp(km, 0, along.at(-1) ?? 0);

  // The first real (non-zero) segment that reaches the target distance
  for (let i = 0; i < path.length - 1; i++) {
    const length = along[i + 1] - along[i];
    if (length > 0 && target <= along[i + 1]) {
      const t = (target - along[i]) / length;
      const [lat1, lng1] = path[i];
      const [lat2, lng2] = path[i + 1];
      return {
        lat: round6(lat1 + t * (lat2 - lat1)),
        lng: round6(lng1 + t * (lng2 - lng1)),
        heading: bearingDegrees(toPoint(path[i]), toPoint(path[i + 1])),
      };
    }
  }
  const [lat, lng] = path[path.length - 1];
  return { lat, lng, heading: null }; // a route of one point (or all equal)
}

// `steps` points evenly spread along the route; the last one is the end.
// The simulation sends one of them every 2 seconds.
export function samplePath(path: LatLngTuple[], steps: number): RoutePoint[] {
  const total = pathLengthKm(path);
  return Array.from({ length: steps }, (_, i) =>
    pointAlong(path, (total * (i + 1)) / steps),
  );
}
