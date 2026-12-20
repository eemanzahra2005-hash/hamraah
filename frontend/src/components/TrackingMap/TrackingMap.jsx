// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Circle, MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet'
import { useTheme } from '../../hooks/useTheme'
import styles from './TrackingMap.module.scss'

// Day 9: OpenStreetMap tiles, free and without an API key (CARTO's dark
// basemap was tried first, but it now needs a key). The map follows the
// app's theme: in dark mode TrackingMap.module.scss turns the SAME tiles
// dark with CSS filters (invert + hue-rotate), only on the tile layer, so
// the brand-coloured markers and route keep their real colours.
const TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

const BRAND = { navy: '#0B1F3A', blue: '#2563EB', sky: '#0EA5E9', slate: '#94A3B8' }
const GLIDE_MS = 1800 // the demo sends a point every 2 s: glide in 1.8 s
const FIT_OPTIONS = { padding: [56, 56], maxZoom: 17 }

// Bootstrap icon of the provider's vehicle (inside the marker)
const VEHICLE_ICONS = {
  BIKE: 'bi-scooter',
  CAR: 'bi-car-front-fill',
  PICKUP: 'bi-truck-flatbed',
  TOW_TRUCK: 'bi-truck',
}

// The customer's pin: a navy teardrop with a car (L.divIcon = HTML + CSS,
// no image files). The HTML is a fixed string, never user text.
const customerIcon = L.divIcon({
  className: styles.customerPin,
  html: '<span><i class="bi bi-car-front-fill"></i></span>',
  iconSize: [36, 46],
  iconAnchor: [18, 44], // the tip of the pin sits on the point
})

// The provider's marker: a royal-blue disc with the vehicle icon, a sky
// pulse ring (UI animations: two rings, one second apart, like a radar),
// and a small arrow (data-heading) that turns with the heading
const providerIconFor = (vehicleType) =>
  L.divIcon({
    className: styles.provider,
    html: `<span class="${styles.pulse}"></span><span class="${styles.pulse} ${styles.pulseLate}"></span><span class="${styles.heading}" data-heading hidden><span></span></span><span class="${styles.disc}"><i class="bi ${VEHICLE_ICONS[vehicleType] ?? 'bi-geo-alt-fill'}"></i></span>`,
    iconSize: [48, 48],
    iconAnchor: [24, 24], // the centre of the disc sits on the point
  })

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Turns the arrow of the provider marker (or hides it: no heading known)
function paintHeading(marker, rotation) {
  const arrow = marker?.getElement()?.querySelector('[data-heading]')
  if (!arrow) return
  arrow.hidden = rotation === null
  if (rotation !== null) arrow.style.transform = `rotate(${rotation}deg)`
}

// The provider marker, made with Leaflet directly (not <Marker>), because it
// is ANIMATED: every new GPS point, it GLIDES there with
// requestAnimationFrame (linear interpolation over 1.8 s) instead of
// jumping. Leaflet draws each frame from lat/lng, so zooming while it moves
// is no problem. The cleanups stop the animation and remove the marker.
function ProviderMarker({ position, heading, vehicleType, label }) {
  const map = useMap()
  const markerRef = useRef(null)
  const shown = useRef(null) // where the marker is drawn now (also mid-glide)
  const rotation = useRef(null) // the arrow's angle, in degrees
  const [first] = useState(() => position) // the start point
  const icon = useMemo(() => providerIconFor(vehicleType), [vehicleType])
  const { lat, lng } = position

  // 1. Create the marker (again if the icon changes); remove it on unmount
  useEffect(() => {
    const at = shown.current ?? first
    const marker = L.marker([at.lat, at.lng], { icon, keyboard: false, zIndexOffset: 500 }).addTo(map)
    markerRef.current = marker
    shown.current = at
    paintHeading(marker, rotation.current)
    return () => {
      marker.remove()
      markerRef.current = null
    }
  }, [map, icon, first])

  // 2. A screen reader / hover name for the marker
  useEffect(() => {
    const element = markerRef.current?.getElement()
    if (!element) return
    element.title = label
    element.setAttribute('aria-label', label)
  }, [label, icon])

  // 3. Glide to the new position
  useEffect(() => {
    const marker = markerRef.current
    if (!marker) return undefined
    const from = shown.current ?? { lat, lng }
    const to = { lat, lng }
    // A big jump (> ~5 km, e.g. the first real GPS fix) or "reduce motion"
    // in the OS settings: no slide, just move it
    const far = Math.abs(to.lat - from.lat) + Math.abs(to.lng - from.lng) > 0.05
    if (far || prefersReducedMotion()) {
      marker.setLatLng([to.lat, to.lng])
      shown.current = to
      return undefined
    }
    const started = performance.now()
    let frame = 0
    const step = (now) => {
      const t = Math.min(1, (now - started) / GLIDE_MS)
      const point = { lat: from.lat + (to.lat - from.lat) * t, lng: from.lng + (to.lng - from.lng) * t }
      marker.setLatLng([point.lat, point.lng])
      shown.current = point
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    // A newer point (or leaving the page) stops this glide where it is; the
    // next glide starts from there, so the marker never jumps back
    return () => cancelAnimationFrame(frame)
  }, [lat, lng])

  // 4. Turn the arrow THE SHORT WAY: 350° -> 10° is +20°, not -340°
  useEffect(() => {
    if (heading === null || heading === undefined) {
      rotation.current = null
    } else {
      const before = rotation.current ?? heading
      const delta = ((((heading - before) % 360) + 540) % 360) - 180
      rotation.current = before + delta
    }
    paintHeading(markerRef.current, rotation.current)
  }, [heading])

  return null
}

// The "camera": fits the map around the customer, the provider and the
// route left, and FOLLOWS them while the provider moves. As soon as the
// user drags or zooms, it stops following and the Recenter button shows.
function Camera({ points, fitKey }) {
  const map = useMap()
  const [follow, setFollow] = useState(true)
  const moving = useRef(false) // true while WE move the map (not the user)
  const box = useRef(null)

  const fit = useCallback(() => {
    if (points.length === 0) return
    moving.current = true
    if (points.length === 1) map.setView(points[0], 16)
    else map.fitBounds(L.latLngBounds(points), FIT_OPTIONS)
  }, [map, points])

  // The latest fit() for the effect below, which must run on a NEW ROUTE
  // only, not every time a point (and so fit) changes
  const fitRef = useRef(fit)
  useEffect(() => {
    fitRef.current = fit
  })

  // The user takes over: stop following
  useEffect(() => {
    const userMoved = () => {
      if (!moving.current) setFollow(false)
    }
    const settled = () => {
      moving.current = false
    }
    map.on('dragstart zoomstart', userMoved)
    map.on('moveend', settled)
    return () => {
      map.off('dragstart zoomstart', userMoved)
      map.off('moveend', settled)
    }
  }, [map])

  // First data, a new route, or "Recenter" clicked: fit everything in
  useEffect(() => {
    if (follow) fitRef.current()
  }, [fitKey, follow])

  // Following: re-fit when someone leaves the view, or when the map could
  // zoom in at least one level (the provider got closer)
  useEffect(() => {
    if (!follow || points.length < 2) return
    const bounds = L.latLngBounds(points)
    const outside = !map.getBounds().pad(-0.05).contains(bounds)
    // fitBounds pads both sides, so the same total padding here
    const padding = L.point(FIT_OPTIONS.padding).multiplyBy(2)
    const closer = map.getBoundsZoom(bounds, false, padding) > map.getZoom() + 1
    if (outside || closer) fit()
  }, [follow, points, map, fit])

  // Clicks on the button must not reach the map (no drag, no zoom)
  useEffect(() => {
    if (!box.current) return
    L.DomEvent.disableClickPropagation(box.current)
    L.DomEvent.disableScrollPropagation(box.current)
  }, [follow])

  if (follow) return null
  return (
    <div ref={box} className={styles.recenter}>
      <button type="button" className="btn btn-sm btn-primary shadow" onClick={() => setFollow(true)}>
        <i className="bi bi-crosshair me-1" aria-hidden="true" /> Recenter
      </button>
    </div>
  )
}

// Leaflet measures its box only once: when the box changes size (mobile
// rotate, the side panel wraps below), tell it to measure again
function AutoResize() {
  const map = useMap()
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])
  return null
}

// Day 9: the live tracking map.
//   customer    { lat, lng }                where help is going
//   provider    { lat, lng, heading } | null
//   path        [[lat, lng], ...]           the route (OSRM, or a straight
//                                           line when OSRM is down)
//   pathIndex   the route segment the provider is on (null = off the route)
//   straight    true when the path is the Haversine straight line
//   areaRadius  Day 10: metres of a sky-blue circle round the customer (0 = none)
// Loaded lazily (React.lazy), like LocationPicker: Leaflet is only
// downloaded on pages that show a map.
export default function TrackingMap({
  customer,
  provider = null,
  path = [],
  pathIndex = null,
  straight = false,
  vehicleType,
  providerLabel = 'Provider',
  customerLabel = 'Customer',
  label = 'Live tracking map',
  areaRadius = 0,
}) {
  const { isDark } = useTheme()
  const providerLat = provider?.lat
  const providerLng = provider?.lng

  // The route split in two: done (faint, dotted) and still to drive (blue)
  const { done, ahead } = useMemo(() => {
    if (path.length < 2) return { done: [], ahead: [] }
    if (providerLat === undefined || pathIndex === null) return { done: [], ahead: path }
    const here = [providerLat, providerLng]
    return {
      done: [...path.slice(0, pathIndex + 1), here],
      ahead: [here, ...path.slice(pathIndex + 1)],
    }
  }, [path, pathIndex, providerLat, providerLng])

  // What the camera keeps in view
  const points = useMemo(() => {
    const list = []
    if (customer) list.push([customer.lat, customer.lng])
    if (providerLat !== undefined) list.push([providerLat, providerLng])
    return list.concat(ahead)
  }, [customer, providerLat, providerLng, ahead])

  // Where the map opens (the camera then fits it around everything)
  const center = customer ? [customer.lat, customer.lng] : provider ? [provider.lat, provider.lng] : [33.6938, 73.0652]
  // Re-fit when a NEW route arrives (its first and last point)
  const fitKey = `${path.length}:${path[0] ?? ''}:${path.at(-1) ?? ''}:${provider ? 1 : 0}`

  return (
    <div className={styles.map} role="region" aria-label={label}>
      <MapContainer center={center} zoom={15} minZoom={10} className={styles.container}>
        <TileLayer url={TILES} attribution={ATTRIBUTION} />

        {done.length > 1 && (
          <Polyline positions={done} pathOptions={{ color: BRAND.slate, weight: 4, opacity: 0.8, dashArray: '2 8' }} />
        )}
        {ahead.length > 1 && (
          <>
            {/* A wider line under the blue one: a "casing", readable on any tile */}
            <Polyline
              positions={ahead}
              pathOptions={{ color: isDark ? BRAND.navy : '#ffffff', weight: 9, opacity: 0.9 }}
            />
            <Polyline
              positions={ahead}
              pathOptions={{ color: BRAND.blue, weight: 5, dashArray: straight ? '10 10' : null }}
            />
          </>
        )}

        {/* Day 10: the job offer shows the customer's AREA (a circle) */}
        {customer && areaRadius > 0 && (
          <Circle
            center={[customer.lat, customer.lng]}
            radius={areaRadius}
            pathOptions={{ color: BRAND.sky, weight: 2, fillColor: BRAND.sky, fillOpacity: 0.15 }}
          />
        )}
        {customer && (
          <Marker
            position={[customer.lat, customer.lng]}
            icon={customerIcon}
            title={customerLabel}
            alt={customerLabel}
          />
        )}
        {provider && (
          <ProviderMarker
            position={{ lat: provider.lat, lng: provider.lng }}
            heading={provider.heading}
            vehicleType={vehicleType}
            label={providerLabel}
          />
        )}

        <Camera points={points} fitKey={fitKey} />
        <AutoResize />
      </MapContainer>
    </div>
  )
}
