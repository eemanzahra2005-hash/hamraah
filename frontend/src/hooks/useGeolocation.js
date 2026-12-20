// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'

// Friendly text for the browser's geolocation error codes
// Fix: maps. Each message says what to do next (allow it, or use the map).
export const GEO_ERRORS = {
  1: 'Location is blocked for this site. To allow it in Chrome, click the icon at the left of the address bar, set Location to “Allow” and press “Use my location” again.',
  2: 'Your location is not available right now (no GPS or Wi-Fi position).',
  3: 'Finding your location took too long.',
  insecure: 'The browser only shares your location on a secure page (https:// or http://localhost).',
  unsupported: 'This browser cannot share its location.',
}

// Custom hook around navigator.geolocation (the browser's GPS / Wi-Fi location).
// It does NOT ask on mount: browsers want permission prompts to follow a
// click, so the component calls locate() from a button.
//
//   const { position, error, loading, locate } = useGeolocation()
//   position = { lat, lng, accuracy } (accuracy in metres)
//   const point = await locate()   // the same position, or null on error
export function useGeolocation(options) {
  const [position, setPosition] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const mounted = useRef(true)

  // Avoid setting state after the component is gone (answer came too late)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // Wraps the browser's callback API in a Promise, so the caller can
  // `await locate()` inside a click handler
  const locate = useCallback(
    () =>
      new Promise((resolve) => {
        if (!('geolocation' in navigator)) {
          setError(GEO_ERRORS.unsupported)
          resolve(null)
          return
        }
        if (window.isSecureContext === false) {
          setError(GEO_ERRORS.insecure)
          resolve(null)
          return
        }
        setLoading(true)
        setError(null)
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => {
            const point = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }
            if (mounted.current) {
              setPosition(point)
              setLoading(false)
            }
            resolve(point)
          },
          (geoError) => {
            if (mounted.current) {
              setError(GEO_ERRORS[geoError.code] ?? 'Could not read your location.')
              setLoading(false)
            }
            resolve(null)
          },
          { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000, ...options },
        )
      }),
    [options],
  )

  return { position, error, loading, locate }
}
