// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { reverseGeocode } from '../api/nominatim'

// Fix: maps. Custom hook: the address of a point, from Nominatim.
//
//   const { address, loading, error } = useReverseGeocode(value)
//   address = { label: 'College Road, F-7/2, Islamabad', full: '…' } | null
//
// DEBOUNCED: while the pin is being dragged or clicked around, nothing is
// asked; only when it has stayed still for `delay` ms. A newer point
// cancels the older request (AbortController), so an old answer can never
// overwrite a new one. Nominatim allows 1 request a second: api/nominatim.js
// queues and caches on top of this.
//
// No setState inside the effect body: "loading" is DERIVED (the answer we
// have is for another point), which is the React 19 way.
export function useReverseGeocode(point, delay = 800) {
  const key = point ? `${point.lat.toFixed(5)},${point.lng.toFixed(5)}` : null
  const [result, setResult] = useState({ key: null, address: null, error: null })

  useEffect(() => {
    if (!key) return undefined
    const [lat, lng] = key.split(',').map(Number)
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const address = await reverseGeocode(lat, lng, { signal: controller.signal })
        setResult({ key, address, error: null })
      } catch (failure) {
        if (failure?.name === 'AbortError') return // a newer point took over
        setResult({ key, address: null, error: 'The address could not be looked up right now. The pin is saved.' })
      }
    }, delay)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [key, delay])

  const ready = result.key === key
  return {
    address: ready ? result.address : null,
    error: ready ? result.error : null,
    loading: Boolean(key) && !ready,
  }
}
