// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'

const GEO_ERRORS = {
  1: 'Location permission is blocked. Allow it in the browser so customers can find you.',
  2: 'Your location is not available right now (no GPS signal).',
  3: 'Finding your location is taking long. Still trying…',
}

const IDLE = { position: null, error: null, code: null }

// Day 10: custom hook around navigator.geolocation.watchPosition().
// Unlike getCurrentPosition() (one answer, Day 8's useGeolocation), WATCH
// keeps calling us every time the phone moves, until clearWatch().
//
//   const { position, error, status } = useWatchPosition(isOnline)
//   position = { lat, lng, accuracy, heading, at }
//   status   = 'off' | 'waiting' | 'ok' | 'denied' | 'error' | 'unsupported'
//
// enabled = false (offline) stops the watch: the cleanup function of the
// effect calls clearWatch, so the GPS is not kept on for nothing (battery).
export function useWatchPosition(enabled) {
  const [state, setState] = useState(IDLE)

  useEffect(() => {
    if (!enabled || !('geolocation' in navigator)) return undefined
    const watchId = navigator.geolocation.watchPosition(
      ({ coords, timestamp }) =>
        setState({
          position: {
            lat: coords.latitude,
            lng: coords.longitude,
            accuracy: coords.accuracy,
            // null when standing still or not known (desktop browsers)
            heading: Number.isFinite(coords.heading) ? coords.heading : null,
            at: timestamp,
          },
          error: null,
          code: null,
        }),
      (geoError) =>
        // Keep the last good position: a timeout does not mean we moved
        setState((current) => ({
          ...current,
          error: GEO_ERRORS[geoError.code] ?? 'Location error.',
          code: geoError.code,
        })),
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    )
    return () => {
      navigator.geolocation.clearWatch(watchId)
      setState(IDLE) // going offline forgets the old position
    }
  }, [enabled])

  let status = 'off'
  if (enabled) {
    if (!('geolocation' in navigator)) status = 'unsupported'
    else if (state.code === 1) status = 'denied'
    else if (state.position) status = 'ok'
    else if (state.error) status = 'error'
    else status = 'waiting'
  }
  return { position: enabled ? state.position : null, error: enabled ? state.error : null, status }
}
