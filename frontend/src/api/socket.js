// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { io } from 'socket.io-client'
import { tokenStorage } from './tokenStorage'

// Socket.io server URL from .env (same port as the API, no /api prefix)
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? 'http://localhost:4000'

// Names of the live events the backend sends (backend/src/notifications/realtime.constants.ts)
export const SOCKET_EVENTS = {
  CONNECTED: 'connected',
  REQUEST_STATUS: 'request:status',
  REQUEST_JOIN: 'request:join', // browser -> server: follow one request
  REQUEST_LEAVE: 'request:leave', // browser -> server: stop following it
  OFFER_NEW: 'offer:new',
  PROVIDER_LOCATION: 'provider:location',
  PAYMENT_UPDATED: 'payment:updated',
  NOTIFICATION_NEW: 'notification:new',
  SOS_NEW: 'sos:new',
  SOS_RESOLVED: 'sos:resolved',
}

// Opens a live connection for the logged-in user. The gateway checks the JWT
// in the handshake ({ auth: { token } }) BEFORE the connection opens, then
// puts the socket in the user's private room (user:<id>) and in the rooms
// of their active requests.
//
// Viva note: `auth` is a FUNCTION, not a fixed object. socket.io calls it on
// every (re)connection, so after the axios interceptor has refreshed the
// 15-minute access token, a reconnect sends the NEW token, not the expired one.
export function createSocket() {
  return io(SOCKET_URL, {
    auth: (callback) => callback({ token: tokenStorage.getAccessToken() }),
    transports: ['websocket'], // skip HTTP long-polling: one connection, no CORS preflight
    autoConnect: true,
    reconnectionDelayMax: 10_000,
  })
}

// Day 9: a READ-ONLY connection for the public share-trip page (no login).
// The share token from the link is the permission: the gateway puts this
// socket in ONE room, track:<requestId>, which only receives the provider's
// position, the ETA and the status. forceNew = never share a connection
// with a logged-in socket in the same tab.
export function createGuestSocket(shareToken) {
  return io(SOCKET_URL, {
    auth: { shareToken },
    transports: ['websocket'],
    forceNew: true,
    reconnectionDelayMax: 10_000,
  })
}
