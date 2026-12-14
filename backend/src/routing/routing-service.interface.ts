// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { GeoPoint } from '../geo/geo.service';

// Road distance and driving time between two points
export interface RouteEstimate {
  distanceKm: number;
  durationMinutes: number; // the ETA
  source: 'osrm' | 'haversine'; // which method produced it (shown in the quote)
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
}
