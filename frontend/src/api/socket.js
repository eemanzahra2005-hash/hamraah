// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { io } from 'socket.io-client'
import { tokenStorage } from './tokenStorage'

// Socket.io server URL from .env (same port as the API, no /api prefix)
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? 'http://localhost:4000'

// Names of the live events the backend sends (backend/src/notifications/realtime.constants.ts)
export const SOCKET_EVENTS = {
  CONNECTED: 'connected',
  REQUEST_STATUS: 'request:status',
  OFFER_NEW: 'offer:new',
  PROVIDER_LOCATION: 'provider:location',
  PAYMENT_UPDATED: 'payment:updated',
  NOTIFICATION_NEW: 'notification:new',
  SOS_NEW: 'sos:new',
  SOS_RESOLVED: 'sos:resolved',
}

// Opens a live connection for the logged-in user. The gateway reads the JWT
// from the handshake ({ auth: { token } }) and puts the socket in the user's
// private room. Prepared on Day 7; the live tracking map uses it next.
export function createSocket() {
  return io(SOCKET_URL, {
    auth: { token: tokenStorage.getAccessToken() },
    transports: ['websocket'],
    autoConnect: true,
  })
}
