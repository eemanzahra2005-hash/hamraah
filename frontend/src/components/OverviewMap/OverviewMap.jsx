// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useRef } from 'react'
import { MapContainer, Marker, TileLayer, Tooltip, useMap } from 'react-leaflet'
import styles from './OverviewMap.module.scss'

const CENTER = [33.6938, 73.0652] // Zero Point, Islamabad
const TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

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
function FitToMarkers({ markers, fitKey }) {
  const map = useMap()
  const markersRef = useRef(markers)
  useEffect(() => {
    markersRef.current = markers
  })
  useEffect(() => {
    const points = markersRef.current.map((marker) => [marker.lat, marker.lng])
    if (points.length === 1) map.setView(points[0], 14)
    else if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 15 })
  }, [map, fitKey])
  return null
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

// Leaflet measures its box once: measure again when the box changes size
function AutoResize() {
  const map = useMap()
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])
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
      <MapContainer center={CENTER} zoom={11} minZoom={9} scrollWheelZoom={false} style={{ height }}>
        <TileLayer attribution={ATTRIBUTION} url={TILES} />
        <FitToMarkers markers={markers} fitKey={fitKey} />
        <FlyToSelected markers={markers} selectedId={selectedId} />
        <AutoResize />
        {markers.map((marker) => (
          <Marker
            key={marker.id}
            position={[marker.lat, marker.lng]}
            icon={iconFor(marker.kind, marker.icon, marker.id === selectedId)}
            zIndexOffset={marker.id === selectedId ? 1000 : marker.kind === 'sos' ? 500 : 0}
            eventHandlers={onSelect ? { click: () => onSelect(marker.id) } : undefined}
            keyboard
            title={marker.label}
          >
            <Tooltip direction="top" offset={[0, -16]}>
              {marker.label}
            </Tooltip>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}
