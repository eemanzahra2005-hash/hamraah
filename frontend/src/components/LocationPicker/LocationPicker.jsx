// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useMemo, useRef, useState } from 'react'
import { MapContainer, Marker, Rectangle, useMap, useMapEvents } from 'react-leaflet'
import { MapAutoResize, MapTiles } from '../maps/MapParts'
import { BRAND, F7_MARKAZ, F7_MARKAZ_LABEL, L } from '../maps/mapSetup'
import { PlaceSearch } from '../maps/PlaceSearch'
import { useGeolocation } from '../../hooks/useGeolocation'
import { useReverseGeocode } from '../../hooks/useReverseGeocode'
import { isInServiceArea, SERVICE_AREA } from '../../utils/validators'
import styles from './LocationPicker.module.scss'

// The same box the backend accepts (@IsInServiceArea), drawn on the map
const AREA_BOUNDS = [
  [SERVICE_AREA.minLat, SERVICE_AREA.minLng],
  [SERVICE_AREA.maxLat, SERVICE_AREA.maxLng],
]
const MAX_BOUNDS = [
  [SERVICE_AREA.minLat - 0.1, SERVICE_AREA.minLng - 0.1],
  [SERVICE_AREA.maxLat + 0.1, SERVICE_AREA.maxLng + 0.1],
]

// A DRAGGABLE pin. L.divIcon draws it with HTML + CSS (maps.scss), so no
// marker image files are needed. The drop-off pin of a tow is navy.
const makePin = (tone) =>
  L.divIcon({
    className: `hm-map-pin hm-map-pin--drag ${tone === 'drop' ? 'hm-map-pin--drop' : ''}`,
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

// Moves the map to the chosen point (after "Use my location" or a search).
// It only moves when the point is off screen or the map is zoomed far out,
// so dragging the pin a little does not make the map jump.
function FollowValue({ value }) {
  const map = useMap()
  useEffect(() => {
    if (!value) return
    const point = L.latLng(value.lat, value.lng)
    if (!map.getBounds().pad(-0.1).contains(point) || map.getZoom() < 14) {
      map.setView(point, Math.max(map.getZoom(), 16), { animate: true })
    }
  }, [map, value])
  return null
}

// Map to pick a point (Day 8; rebuilt in "Fix: maps"):
// - search a place (Pakistan only), "Use my location", or tap the map;
//   then drag the pin to the exact spot
// - under the map: the ADDRESS of the pin (Nominatim, looked up when the pin
//   stops moving) and its coordinates
// - no location (blocked, timed out, outside the twin cities): the pin goes
//   to F-7 Markaz, Islamabad, with a message saying so
//
// Used by the booking wizard (where the customer is, the tow drop-off),
// partner registration and the partner's business profile. Loaded lazily
// (React.lazy): Leaflet is only downloaded when a map is shown.
//
//   value      { lat, lng } | null
//   onChange   ({ lat, lng }) => void
//   onAddress  (label) => void   optional: the address of the pin, when known
//   searchHint text for the search box (e.g. the place heard by voice booking)
export default function LocationPicker({
  value,
  onChange,
  onAddress,
  searchHint = '',
  height = 300,
  tone = 'primary',
  label = 'Map',
}) {
  const pin = useMemo(() => makePin(tone), [tone])
  const geo = useGeolocation()
  const [fallback, setFallback] = useState(null) // why the pin was put at F-7 Markaz
  const [accuracy, setAccuracy] = useState(null) // metres, after "Use my location"
  const { address, loading: addressLoading, error: addressError } = useReverseGeocode(value)

  // Tell the page the address, without re-running when its callback changes
  const onAddressRef = useRef(onAddress)
  useEffect(() => {
    onAddressRef.current = onAddress
  })
  useEffect(() => {
    if (address?.label) onAddressRef.current?.(address.label)
  }, [address])

  const pick = (point) => {
    setFallback(null)
    setAccuracy(null)
    onChange({ lat: point.lat, lng: point.lng })
  }

  // "Use my location" (a click first: browsers want permission prompts to
  // follow a user action). No answer, or outside the service area: F-7 Markaz.
  const locate = async () => {
    setFallback(null)
    const point = await geo.locate()
    if (point && isInServiceArea(point.lat, point.lng)) {
      onChange({ lat: point.lat, lng: point.lng })
      setAccuracy(Math.round(point.accuracy))
      return
    }
    onChange(F7_MARKAZ)
    setAccuracy(null)
    setFallback(point ? 'outside' : 'failed')
  }

  return (
    <div className={styles.picker}>
      <div className={styles.toolbar}>
        <PlaceSearch
          initialQuery={searchHint}
          onSelect={pick}
          isAllowed={(place) => isInServiceArea(place.lat, place.lng)}
        />
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={locate} disabled={geo.loading}>
          {geo.loading ? (
            <span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />
          ) : (
            <i className="bi bi-crosshair me-1" aria-hidden="true" />
          )}
          {geo.loading ? 'Finding you…' : 'Use my location'}
        </button>
      </div>

      {fallback && (
        <div className="alert alert-warning small mb-0" role="alert">
          <i className="bi bi-geo-alt me-1" aria-hidden="true" />
          {fallback === 'outside'
            ? 'You seem to be outside Islamabad / Rawalpindi.'
            : (geo.error ?? 'We could not find your location.')}{' '}
          The pin is at <strong>{F7_MARKAZ_LABEL}</strong> for now: drag it to the right spot, tap the map, or search
          for a place.
        </div>
      )}

      <div className={styles.map} role="group" aria-label={label}>
        <MapContainer
          center={value ? [value.lat, value.lng] : [F7_MARKAZ.lat, F7_MARKAZ.lng]}
          zoom={value ? 16 : 12}
          minZoom={10}
          maxBounds={MAX_BOUNDS}
          scrollWheelZoom={false}
          className={styles.container}
          style={{ height }}
        >
          <MapTiles />
          <Rectangle
            bounds={AREA_BOUNDS}
            pathOptions={{ color: BRAND.blue, weight: 1, dashArray: '6 6', fillOpacity: 0.03 }}
            interactive={false}
          />
          <ClickHandler onPick={pick} />
          <FollowValue value={value} />
          <MapAutoResize />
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
                  pick({ lat, lng })
                },
              }}
            />
          )}
        </MapContainer>
        {!value && (
          <span className={styles.hint} aria-hidden="true">
            <i className="bi bi-hand-index-thumb me-1" /> Tap the map to drop the pin
          </span>
        )}
      </div>

      {/* The address + coordinates of the pin. aria-live: a screen reader
          hears the new address after a click or a drag. */}
      <div className={styles.readout} aria-live="polite">
        {value ? (
          <>
            <i className={`bi bi-geo-alt-fill ${styles.readoutIcon}`} aria-hidden="true" />
            <span className={styles.address} title={address?.full}>
              {addressLoading
                ? 'Finding the address…'
                : (address?.label ?? addressError ?? 'No street address here; the pin is saved.')}
            </span>
            <span className={styles.coords}>
              {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
              {accuracy ? ` · ±${accuracy} m` : ''}
            </span>
          </>
        ) : (
          <span className="text-muted-hm">No point yet: search for a place, use your location, or tap the map.</span>
        )}
      </div>
    </div>
  )
}
