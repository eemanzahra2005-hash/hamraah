// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useRef, useState } from 'react'
import { MapContainer, Marker, Tooltip, useMap } from 'react-leaflet'
import { glideMarker } from '../maps/glide'
import { MapAutoResize, MapTiles } from '../maps/MapParts'
import { F7_MARKAZ, L } from '../maps/mapSetup'
import styles from './OverviewMap.module.scss'

const GLIDE_MS = 1200 // a provider's new GPS point slides in over 1.2 s

// kind -> colour of the round marker (brand palette; never orange)
//   request  royal blue   a request being worked on (customer's point)
//   searching sky        still looking for a provider
//   stuck    red          searching after every offer was turned down
//   provider navy        a provider's live position
//   sos      red, pulse   an OPEN SOS
//   done     slate        resolved / finished
//   business navy        a pump or workshop
const KINDS = ['request', 'searching', 'stuck', 'provider', 'sos', 'done', 'business']

// L.divIcon = HTML + CSS markers (no image files). The HTML is a FIXED
// string built from our own icon names, never from user text (no XSS);
// names and addresses go in the <Tooltip>, which React escapes.
const icons = new Map()
function iconFor(kind, icon, selected) {
  const key = `${kind}|${icon}|${selected}`
  if (!icons.has(key)) {
    const safeKind = KINDS.includes(kind) ? kind : 'request'
    const safeIcon = /^bi-[a-z0-9-]+$/.test(icon) ? icon : 'bi-geo-alt-fill'
    icons.set(
      key,
      L.divIcon({
        className: `${styles.marker} ${styles[safeKind]} ${selected ? styles.selected : ''}`,
        html: `<span class="${styles.ring}"></span><span class="${styles.disc}"><i class="bi ${safeIcon}"></i></span>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      }),
    )
  }
  return icons.get(key)
}

// Fit the map to all the markers when fitKey changes (first load, or a
// new filter), NOT on every live update: the admin may be zoomed in.
function fitTo(map, markers) {
  const points = markers.map((marker) => [marker.lat, marker.lng])
  if (points.length === 1) map.setView(points[0], 14)
  else if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 15 })
}

function FitToMarkers({ markers, fitKey }) {
  const map = useMap()
  const markersRef = useRef(markers)
  useEffect(() => {
    markersRef.current = markers
  })
  useEffect(() => {
    fitTo(map, markersRef.current)
  }, [map, fitKey])
  return null
}

// Fix: maps. "Fit all": back to the view with every marker (the admin may
// have zoomed into one street)
function FitAllButton({ markers }) {
  const map = useMap()
  const box = useRef(null)
  // clicks on the button must not reach the map (no drag, no zoom)
  useEffect(() => {
    L.DomEvent.disableClickPropagation(box.current)
    L.DomEvent.disableScrollPropagation(box.current)
  }, [])
  return (
    <div ref={box} className={styles.fitAll}>
      <button
        type="button"
        className="btn btn-sm btn-light shadow"
        onClick={() => fitTo(map, markers)}
        disabled={markers.length === 0}
      >
        <i className="bi bi-arrows-fullscreen me-1" aria-hidden="true" /> Fit all
      </button>
    </div>
  )
}

// Fix: maps (smooth movement). react-leaflet would JUMP a marker to each
// new position. This one is created at its first position and then GLIDES
// to every new one (components/maps/glide.js); react-leaflet itself never
// moves it, because the position prop it gets never changes.
function GlidingMarker({ position, children, ...props }) {
  const markerRef = useRef(null)
  const [start] = useState(position)
  const shown = useRef(position)
  const { lat, lng } = position
  useEffect(() => {
    const marker = markerRef.current
    if (!marker) return undefined
    return glideMarker(marker, shown.current, { lat, lng }, GLIDE_MS, (point) => {
      shown.current = point
    })
  }, [lat, lng])
  return (
    <Marker ref={markerRef} position={[start.lat, start.lng]} {...props}>
      {children}
    </Marker>
  )
}

// Fly to the selected marker (a click in the list next to the map)
function FlyToSelected({ markers, selectedId }) {
  const map = useMap()
  const target = markers.find((marker) => marker.id === selectedId)
  const lat = target?.lat
  const lng = target?.lng
  useEffect(() => {
    if (lat === undefined || lng === undefined) return
    map.flyTo([lat, lng], Math.max(map.getZoom(), 14), { duration: 0.6 })
  }, [map, lat, lng])
  return null
}

// Day 11: a map with MANY markers: the admin's live requests and SOS
// alerts. markers = [{ id, lat, lng, kind, icon, label }]; a click calls
// onSelect(id). Loaded lazily (React.lazy) like the other maps, so Leaflet
// is only downloaded by pages that show one. Dark mode: the same CSS
// filter on the tile layer as the tracking map (Day 9).
export default function OverviewMap({ markers, selectedId, onSelect, fitKey = 'first', height = 380, label = 'Map' }) {
  return (
    <div className={styles.map} role="region" aria-label={label}>
      <MapContainer
        center={[F7_MARKAZ.lat, F7_MARKAZ.lng]}
        zoom={11}
        minZoom={9}
        scrollWheelZoom={false}
        style={{ height }}
      >
        <MapTiles />
        <FitToMarkers markers={markers} fitKey={fitKey} />
        <FlyToSelected markers={markers} selectedId={selectedId} />
        <MapAutoResize />
        <FitAllButton markers={markers} />
        {markers.map((marker) => (
          <GlidingMarker
            key={marker.id}
            position={{ lat: marker.lat, lng: marker.lng }}
            icon={iconFor(marker.kind, marker.icon, marker.id === selectedId)}
            zIndexOffset={marker.id === selectedId ? 1000 : marker.kind === 'sos' ? 500 : 0}
            eventHandlers={onSelect ? { click: () => onSelect(marker.id) } : undefined}
            keyboard
            title={marker.label}
          >
            <Tooltip direction="top" offset={[0, -16]}>
              {marker.label}
            </Tooltip>
          </GlidingMarker>
        ))}
      </MapContainer>
    </div>
  )
}
