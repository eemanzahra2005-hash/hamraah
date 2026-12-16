// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import { CircleMarker, MapContainer, Rectangle, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { SERVICE_AREA } from '../../utils/validators'
import styles from './LocationPicker.module.scss'

// Centre of the twin cities (Zero Point, Islamabad)
const CENTER = [33.6938, 73.0652]
// The same box the backend accepts (@IsInServiceArea), drawn on the map
const AREA_BOUNDS = [
  [SERVICE_AREA.minLat, SERVICE_AREA.minLng],
  [SERVICE_AREA.maxLat, SERVICE_AREA.maxLng],
]

// Listens for clicks on the map and reports the clicked point
function ClickHandler({ onPick }) {
  useMapEvents({
    click: (event) => onPick({ lat: event.latlng.lat, lng: event.latlng.lng }),
  })
  return null
}

// Moves the map to the chosen point (e.g. after "Use my location")
function FollowValue({ value }) {
  const map = useMap()
  useEffect(() => {
    if (value) map.setView([value.lat, value.lng], Math.max(map.getZoom(), 15), { animate: true })
  }, [map, value])
  return null
}

// Map to pick a business location (partner registration).
// react-leaflet renders Leaflet maps as React components; the tiles are
// OpenStreetMap images. A CircleMarker is used instead of Leaflet's default
// pin, because the pin needs image files that bundlers often lose.
//
// This file is loaded lazily (React.lazy), so Leaflet (~150 kB) is only
// downloaded when someone actually registers a business.
export default function LocationPicker({ value, onChange }) {
  return (
    <div className={styles.map}>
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
          <CircleMarker
            center={[value.lat, value.lng]}
            radius={10}
            pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#2563EB', fillOpacity: 1 }}
          />
        )}
      </MapContainer>
    </div>
  )
}
