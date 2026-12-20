// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Fix: maps. Addresses from OpenStreetMap's free geocoder, Nominatim:
//   reverse:  a point on the map  -> "College Road, F-7/2, Islamabad"
//   search:   "Faisal Mosque"     -> points (Pakistan only)
//
// Nominatim's usage policy (https://operations.osmfoundation.org/policies/nominatim/)
// and how this file follows it:
// - at most ONE request per second   -> a queue keeps >= 1.1 s between calls
// - cache the answers                 -> the same point / text is asked once
// - no search-as-you-type             -> search runs on Enter / the button only
// - identify the application          -> the browser sends the page's Referer
//   (a browser cannot set User-Agent); no personal data is sent
// - attribution                       -> "© OpenStreetMap contributors" on the map
// We call it directly with fetch (not our axios instance): it is not our
// backend and must not get our access token.

const BASE = 'https://nominatim.openstreetmap.org'
const MIN_GAP_MS = 1100
// Twin cities, as a hint for search ("prefer results in this box"):
// left, top, right, bottom = lon/lat
const VIEWBOX = '72.75,33.85,73.35,33.42'

let lastCall = 0
let queue = Promise.resolve()
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Runs fn() when it is its turn, at least MIN_GAP_MS after the last call
function throttled(fn, signal) {
  const run = queue.then(async () => {
    const wait = lastCall + MIN_GAP_MS - Date.now()
    if (wait > 0) await sleep(wait)
    // dropped while waiting (the pin moved again): no request at all
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    lastCall = Date.now()
    return fn()
  })
  queue = run.catch(() => {}) // one failure must not block the queue
  return run
}

// A small cache (newest kept, oldest dropped after 100 entries)
const cache = new Map()
function remember(key, value) {
  cache.set(key, value)
  if (cache.size > 100) cache.delete(cache.keys().next().value)
  return value
}

async function getJson(path, params, signal) {
  const url = `${BASE}${path}?${new URLSearchParams({ format: 'jsonv2', 'accept-language': 'en', ...params })}`
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`Nominatim ${response.status}`)
  return response.json()
}

// A short, readable address from Nominatim's address parts:
// the place name or house + road, then the sector, then the city
export function shortAddress(result) {
  const a = result?.address ?? {}
  const first = result?.name || [a.house_number, a.road].filter(Boolean).join(' ') || a.road
  const parts = [
    first,
    first !== a.road ? a.road : null,
    a.neighbourhood || a.quarter || a.suburb, // the most exact sector: "F-7/2" before "F-7"
    a.city || a.town || a.village || a.county || a.state,
  ]
  // no empty parts, no repeats ("Islamabad, Islamabad")
  const unique = [...new Set(parts.filter(Boolean))]
  return unique.join(', ') || result?.display_name || ''
}

// Point -> address. Points closer than ~11 m share an answer (4 decimals).
export async function reverseGeocode(lat, lng, { signal } = {}) {
  const key = `r:${lat.toFixed(4)},${lng.toFixed(4)}`
  if (cache.has(key)) return cache.get(key)
  const data = await throttled(
    () => getJson('/reverse', { lat: lat.toFixed(6), lon: lng.toFixed(6), zoom: '18', addressdetails: '1' }, signal),
    signal,
  )
  if (data?.error) return remember(key, null) // e.g. "Unable to geocode" (open sea)
  return remember(key, { label: shortAddress(data), full: data.display_name ?? '' })
}

// Text -> up to 6 places in PAKISTAN only (countrycodes=pk), the twin
// cities first (viewbox is a preference, not a limit)
export async function searchPlaces(query, { signal } = {}) {
  const text = query.trim()
  if (text.length < 2) return []
  const key = `s:${text.toLowerCase()}`
  if (cache.has(key)) return cache.get(key)
  const data = await throttled(
    () =>
      getJson('/search', { q: text, countrycodes: 'pk', limit: '6', addressdetails: '1', viewbox: VIEWBOX }, signal),
    signal,
  )
  const places = (Array.isArray(data) ? data : []).map((item) => ({
    id: String(item.place_id),
    lat: Number(item.lat),
    lng: Number(item.lon),
    label: shortAddress(item),
    full: item.display_name ?? '',
  }))
  return remember(key, places)
}

// For the tests: forget the cache and the last call time
export function resetNominatimForTests() {
  cache.clear()
  lastCall = 0
  queue = Promise.resolve()
}
