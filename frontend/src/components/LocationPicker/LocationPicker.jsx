// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useMemo } from 'react'
import { MapContainer, Marker, Rectangle, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { SERVICE_AREA } from '../../utils/validators'
import styles from './LocationPicker.module.scss'

// Centre of the twin cities (Zero Point, Islamabad)
const CENTER = [33.6938, 73.0652]
// The same box the backend accepts (@IsInServiceArea), drawn on the map
const AREA_BOUNDS = [
  [SERVICE_AREA.minLat, SERVICE_AREA.minLng],
  [SERVICE_AREA.maxLat, SERVICE_AREA.maxLng],
]

// Day 8: a DRAGGABLE pin. L.divIcon draws the pin with HTML + CSS, so no
// marker image files are needed (Leaflet's default pin images are often
// lost by bundlers). The HTML is a fixed string, never user text.
const makePin = (tone) =>
  L.divIcon({
    className: `${styles.pin} ${tone === 'drop' ? styles.pinDrop : ''}`,
    html: '<span></span>',
    iconSize: [30, 40],
    iconAnchor: [15, 38], // the tip of the pin sits on the point
  })

// Listens for clicks on the map and reports the clicked point
function ClickHandler({ onPick }) {
  useMapEvents({
    click: (event) => onPick({ lat: event.latlng.lat, lng: event.latlng.lng }),
  })
  return null
}

// Moves the map to the chosen point, e.g. after "Use my location".
// It only moves when the point is off screen or the map is zoomed far out,
// so dragging the pin a little does not make the map jump.
function FollowValue({ value }) {
  const map = useMap()
  useEffect(() => {
    if (!value) return
    const point = L.latLng(value.lat, value.lng)
    if (!map.getBounds().contains(point) || map.getZoom() < 14) {
      map.setView(point, Math.max(map.getZoom(), 15), { animate: true })
    }
  }, [map, value])
  return null
}

// Map to pick a point: click anywhere, or drag the pin to adjust it.
// react-leaflet renders Leaflet maps as React components; the tiles are
// OpenStreetMap images.
//
// Used by partner registration (business location) and the booking wizard
// (where the customer is, and the tow drop-off). Loaded lazily with
// React.lazy, so Leaflet (~150 kB) is only downloaded when a map is shown.
export default function LocationPicker({ value, onChange, height = 260, tone = 'primary', label = 'Map' }) {
  const pin = useMemo(() => makePin(tone), [tone])

  return (
    <div className={styles.map} role="group" aria-label={label}>
      <MapContainer
        center={value ? [value.lat, value.lng] : CENTER}
        zoom={value ? 15 : 11}
        minZoom={10}
        maxBounds={[
          [SERVICE_AREA.minLat - 0.1, SERVICE_AREA.minLng - 0.1],
          [SERVICE_AREA.maxLat + 0.1, SERVICE_AREA.maxLng + 0.1],
        ]}
        scrollWheelZoom={false}
        className={styles.container}
        style={{ height }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Rectangle
          bounds={AREA_BOUNDS}
          pathOptions={{ color: '#2563EB', weight: 1, dashArray: '6 6', fillOpacity: 0.03 }}
        />
        <ClickHandler onPick={onChange} />
        <FollowValue value={value} />
        {value && (
          <Marker
            position={[value.lat, value.lng]}
            icon={pin}
            draggable
            autoPan
            title="Drag to adjust"
            eventHandlers={{
              dragend: (event) => {
                const { lat, lng } = event.target.getLatLng()
                onChange({ lat, lng })
              },
            }}
          />
        )}
      </MapContainer>
    </div>
  )
}
