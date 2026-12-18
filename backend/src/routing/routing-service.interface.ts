// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { GeoPoint } from '../geo/geo.service';

// Road distance and driving time between two points
export interface RouteEstimate {
  distanceKm: number;
  durationMinutes: number; // the ETA
  source: 'osrm' | 'haversine'; // which method produced it (shown in the quote)
}

// Day 9: one point of a route line, as [latitude, longitude].
// That is the order Leaflet wants, so the frontend can draw it as it is.
// (OSRM and GeoJSON use the opposite order, [longitude, latitude].)
export type LatLngTuple = [number, number];

// Day 9: a route WITH its shape, for the live map: the estimate plus every
// point along the road, from the start (the provider) to the end (the
// customer)
export interface RoutePath extends RouteEstimate {
  path: LatLngTuple[];
}

// The contract of every routing implementation (OSRM and Haversine).
// Callers inject ROUTING_SERVICE and never know which one they got.
export interface RoutingService {
  // From EVERY origin to ONE destination, in the same order as origins.
  // e.g. 5 providers -> the customer = 5 estimates in one call.
  routesTo(
    origins: GeoPoint[],
    destination: GeoPoint,
  ): Promise<RouteEstimate[]>;

  // Day 9: ONE route with its line on the map (live tracking)
  routeBetween(from: GeoPoint, to: GeoPoint): Promise<RoutePath>;
}
