// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// Injection token for the routing service (Day 4). Like PRICING_STRATEGY:
// RoutingService is an interface, so a token is the key Nest uses.
export const ROUTING_SERVICE = Symbol('ROUTING_SERVICE');

// Values of the ROUTING_PROVIDER environment variable
export const ROUTING_PROVIDERS = ['osrm', 'haversine'] as const;
export type RoutingProviderName = (typeof ROUTING_PROVIDERS)[number];
export const DEFAULT_ROUTING_PROVIDER: RoutingProviderName = 'osrm';

// Haversine estimate: roads are never a straight line, so the straight
// distance is multiplied by 1.3, and the time assumes 30 km/h city traffic.
export const ROAD_FACTOR = 1.3;
export const CITY_SPEED_KMH = 30;

// OSRM (Open Source Routing Machine): free public demo server with real
// road data from OpenStreetMap. Its fair-use policy allows about one request
// per second, so we ask for ALL candidate providers in ONE "table" request.
export const OSRM_BASE_URL = 'https://router.project-osrm.org';
// Give up after 4 seconds: a customer waiting for a quote should not wait
// for a slow server. We fall back to the Haversine estimate instead.
export const OSRM_TIMEOUT_MS = 4000;
