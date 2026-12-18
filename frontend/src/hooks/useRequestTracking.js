// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { getErrorMessage } from '../api/errors'
import { requestsApi } from '../api/requestsApi'
import { createGuestSocket, SOCKET_EVENTS } from '../api/socket'
import { DRIVING_STATUSES, TRACKING_STATUSES, isActiveStatus } from '../config/requestStatus'
import { useSocket } from './useSocket'

const POLL_MS = 10_000 // socket down: ask GET .../route every 10 s instead
const REROUTE_MIN_MS = 15_000 // off the route: a new route at most every 15 s

const EMPTY = {
  key: null, // which request this state belongs to
  route: null, // { path, routeDistanceKm, routeDurationMinutes }
  customer: null, // { lat, lng }
  provider: null, // { lat, lng, heading, at }
  distanceKm: null, // road km left
  etaMinutes: null,
  nearby: false,
  pathIndex: null, // the route segment the provider is on
  source: null, // 'osrm' | 'haversine'
  simulated: false,
  demo: null, // { step, steps } while the demo simulation runs
  error: null, // { status, message } of the last failed route call
}

// All the tracking data in ONE reducer: a socket event changes several
// fields at once (position, distance, ETA...), and a reducer keeps those
// changes together and easy to test.
function trackingReducer(state, action) {
  switch (action.type) {
    // GET /requests/:id/route (or /track/:token/route) answered
    case 'route': {
      const { route, key } = action
      return {
        ...state,
        key,
        route: {
          path: route.path,
          routeDistanceKm: route.routeDistanceKm,
          routeDurationMinutes: route.routeDurationMinutes,
        },
        customer: route.customer,
        provider: route.provider,
        distanceKm: route.distanceKm,
        etaMinutes: route.etaMinutes,
        nearby: route.nearby,
        pathIndex: route.pathIndex,
        source: route.source,
        error: null,
      }
    }
    case 'failed':
      return { ...state, key: action.key, error: action.error }
    // "provider:location" from the socket
    case 'location': {
      const event = action.event
      return {
        ...state,
        provider: {
          lat: event.lat,
          lng: event.lng,
          heading: event.heading ?? state.provider?.heading ?? null,
          at: event.at,
        },
        // The Day 5 endpoint (PATCH /providers/me/location) sends only the
        // position: keep the last distance and ETA until the next full event
        distanceKm: event.distanceKm ?? state.distanceKm,
        etaMinutes: event.etaMinutes ?? state.etaMinutes,
        nearby: event.nearby ?? state.nearby,
        pathIndex: 'pathIndex' in event ? event.pathIndex : state.pathIndex,
        source: event.source ?? state.source,
        simulated: Boolean(event.simulated),
        demo: event.demo ?? null,
      }
    }
    default:
      return state
  }
}

// Day 9: CUSTOM HOOK for live tracking, used by BOTH map pages:
//
//   useRequestTracking({ requestId, status })        customer's request page
//   useRequestTracking({ shareToken, status, onStatus })  public share page
//
// It wraps three things so the pages stay simple:
// 1. The socket: the logged-in user's shared socket (SocketProvider), or,
//    on the share page, its own GUEST socket (auth: { shareToken }), opened
//    here and closed when the page unmounts.
// 2. The data: GET .../route once (the line, distance, ETA), then every
//    "provider:location" event moves the marker and updates the ETA.
// 3. Failures: "Reconnecting…" while the socket is down, and the polling
//    fallback (GET .../route every 10 s) until it is back.
//
// status = the request status the page knows. The map only runs from
// ACCEPTED to IN_PROGRESS; a status change loads the route again (e.g. at
// ARRIVED the line disappears and the ETA becomes 0).
export function useRequestTracking({ requestId, shareToken, status, onStatus }) {
  const guestMode = Boolean(shareToken)
  const key = shareToken ?? requestId
  const tracking = TRACKING_STATUSES.includes(status)
  const open = isActiveStatus(status) // not finished: keep listening

  const shared = useSocket()
  const [guest, setGuest] = useState({ socket: null, connected: false })
  const [stored, dispatch] = useReducer(trackingReducer, EMPTY)
  // Data of ANOTHER request (the page moved to a new id) is never shown
  const state = stored.key === key ? stored : EMPTY

  const [version, setVersion] = useState(0)
  const refresh = useCallback(() => setVersion((value) => value + 1), [])

  // ---------- 1. The socket ----------
  // Share page: a guest socket of its own, while the trip is not over.
  // It is published to state when it CONNECTS (like SocketProvider).
  useEffect(() => {
    if (!guestMode || !open) return undefined
    const live = createGuestSocket(shareToken)
    const onConnect = () => setGuest({ socket: live, connected: true })
    const onDisconnect = () => setGuest({ socket: live, connected: false })
    live.on('connect', onConnect)
    live.on('disconnect', onDisconnect)
    live.on('connect_error', onDisconnect)
    return () => {
      live.off('connect', onConnect)
      live.off('disconnect', onDisconnect)
      live.off('connect_error', onDisconnect)
      live.disconnect() // no socket outlives the page
      setGuest({ socket: null, connected: false })
    }
  }, [guestMode, shareToken, open])

  const socket = guestMode ? guest.socket : shared.socket
  const connected = guestMode ? guest.connected : shared.connected
  // live = events arrive; connecting = the first connection is not up yet;
  // reconnecting = it dropped and socket.io tries again by itself;
  // offline = it gave up (polling only)
  const connection = connected ? 'live' : !socket ? 'connecting' : socket.active ? 'reconnecting' : 'offline'

  // ---------- 2. Socket events ----------
  // The latest values for the listeners, in refs, so a new render does not
  // unsubscribe and subscribe again (same idea as useSocketEvent)
  const latest = useRef({ lastTry: 0 })
  useEffect(() => {
    latest.current = { ...latest.current, onStatus, status, route: state.route, refresh }
  })

  useEffect(() => {
    if (!socket) return undefined
    // Guests are only in their own track room; a logged-in user gets the
    // events of all their requests, so filter on the id
    const mine = (event) => guestMode || event.requestId === requestId

    const onLocation = (event) => {
      if (!mine(event)) return
      dispatch({ type: 'location', event })
      const now = latest.current
      if (!DRIVING_STATUSES.includes(now.status)) return
      const since = Date.now() - now.lastTry
      // No route yet (the first call said "no location shared yet"): now
      // there is one, so load the line (at most every 3 s)
      const missing = !now.route && since > 3_000
      // The provider left the route (the server says pathIndex: null):
      // plan a new one, but not more than every 15 s
      const lost =
        'pathIndex' in event && event.pathIndex === null && now.route?.path.length > 0 && since > REROUTE_MIN_MS
      if (missing || lost) now.refresh()
    }
    const onStatusEvent = (event) => {
      if (mine(event)) latest.current.onStatus?.(event)
    }

    socket.on(SOCKET_EVENTS.PROVIDER_LOCATION, onLocation)
    socket.on(SOCKET_EVENTS.REQUEST_STATUS, onStatusEvent)
    return () => {
      socket.off(SOCKET_EVENTS.PROVIDER_LOCATION, onLocation)
      socket.off(SOCKET_EVENTS.REQUEST_STATUS, onStatusEvent)
    }
  }, [socket, guestMode, requestId])

  // ---------- 3. The route ----------
  // First load, every status change, and every refresh()
  useEffect(() => {
    if (!tracking || !key) return undefined
    const controller = new AbortController()
    latest.current.lastTry = Date.now()
    const call = guestMode
      ? requestsApi.trackRoute(shareToken, controller.signal)
      : requestsApi.route(requestId, controller.signal)
    call
      .then((route) => dispatch({ type: 'route', route, key }))
      .catch((error) => {
        if (controller.signal.aborted) return
        dispatch({
          type: 'failed',
          key,
          error: { status: error?.response?.status ?? null, message: getErrorMessage(error) },
        })
      })
    return () => controller.abort() // leaving the page cancels the call
  }, [tracking, key, guestMode, shareToken, requestId, status, version])

  // ---------- 4. Polling fallback ----------
  // No live events: ask again every 10 s (only while the tab is visible).
  // The server keeps the planned route, so this never spams OSRM.
  useEffect(() => {
    if (!tracking || connection === 'live') return undefined
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [tracking, connection, refresh])

  // Back online after a DROP: load once, events may have been missed
  // (not after the first connect: the route was just loaded)
  const lastConnection = useRef(connection)
  useEffect(() => {
    const before = lastConnection.current
    if (connection === 'live' && (before === 'reconnecting' || before === 'offline')) refresh()
    lastConnection.current = connection
  }, [connection, refresh])

  return {
    tracking, // is there a live map to show?
    driving: DRIVING_STATUSES.includes(status),
    loading: tracking && !state.route && !state.error,
    error: state.error,
    path: state.route?.path ?? [],
    routeDistanceKm: state.route?.routeDistanceKm ?? null,
    customer: state.customer,
    provider: state.provider,
    distanceKm: state.distanceKm,
    etaMinutes: state.etaMinutes,
    nearby: state.nearby,
    pathIndex: state.pathIndex,
    source: state.source,
    simulated: state.simulated,
    demo: state.demo,
    connection,
    refresh,
  }
}
