// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5: names shared by the Socket.io gateway and the services that emit.

// The React app (Vite dev server). Used for CORS by both the REST API
// (main.ts) and the Socket.io gateway.
export const FRONTEND_ORIGIN = 'http://localhost:5173';

// Events the server sends to the browser
export const WS_EVENTS = {
  CONNECTED: 'connected', // after login: your user id and the rooms you joined
  REQUEST_STATUS: 'request:status', // ACCEPTED, ON_THE_WAY ... COMPLETED, CANCELLED
  OFFER_NEW: 'offer:new', // to a provider: a job to accept within 45 s
  PROVIDER_LOCATION: 'provider:location', // the provider moved (live map)
  PAYMENT_UPDATED: 'payment:updated', // paid, failed, refunded, cash confirmed
  NOTIFICATION_NEW: 'notification:new', // a new row in GET /notifications/me
  // Day 6: to the "admins" room
  SOS_NEW: 'sos:new', // a customer pressed SOS
  SOS_RESOLVED: 'sos:resolved', // an admin closed an SOS
} as const;

// Events the browser sends to the server
export const WS_MESSAGES = {
  JOIN_REQUEST: 'request:join', // { requestId }: follow one request live
  LEAVE_REQUEST: 'request:leave',
} as const;

// A "room" is a named group of sockets: emitting to a room reaches every
// socket in it. Every user has a private room, every request has one.
export const userRoom = (userId: string) => `user:${userId}`;
export const requestRoom = (requestId: string) => `request:${requestId}`;
// Day 6: every admin's socket joins this room, so an SOS reaches all
// admins who are online with ONE emit
export const ADMINS_ROOM = 'admins';

// Day 9: family members who opened the share-trip link (no account).
// A SEPARATE room from request:<id>, because they must get less: only the
// provider's position, the ETA and the status (no payments, no prices, no
// ids). Their socket can join this room and nothing else.
export const trackRoom = (requestId: string) => `track:${requestId}`;
