// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { lazy, Suspense } from 'react'
import { LoadingButton } from '../../../../components/LoadingButton/LoadingButton'
import { Skeleton } from '../../../../components/Skeleton/Skeleton'
import { WeatherAlerts } from '../../../../components/WeatherAlerts/WeatherAlerts'
import { ADDRESS_LENGTH } from '../../../../config/booking'
import { useGeolocation } from '../../../../hooks/useGeolocation'
import { isInServiceArea } from '../../../../utils/validators'

// React.lazy: Leaflet is only downloaded when this step is opened
const LocationPicker = lazy(() => import('../../../../components/LocationPicker/LocationPicker'))

// Step 4: where the customer is. "Use my location" (GPS through the
// useGeolocation hook), or tap the map, then drag the pin to adjust.
// The address box adds a landmark, because a GPS point alone is hard to
// find at night on a busy road.
export function LocationStep({ state, dispatch }) {
  const { locate, loading, error: geoError } = useGeolocation()

  const useMyLocation = async () => {
    const point = await locate()
    if (point) dispatch({ type: 'SET_LOCATION', location: { lat: point.lat, lng: point.lng } })
  }

  const outside = state.location && !isInServiceArea(state.location.lat, state.location.lng)

  return (
    <div className="d-flex flex-column gap-3">
      <div className="d-flex flex-wrap align-items-center gap-2">
        <LoadingButton variant="outline-primary" onClick={useMyLocation} loading={loading} loadingText="Finding you…">
          <i className="bi bi-crosshair" aria-hidden="true" /> Use my location
        </LoadingButton>
        <span className="small text-muted-hm">or tap the map, then drag the pin to the exact spot.</span>
      </div>
      {geoError && (
        <div className="alert alert-warning small mb-0" role="alert">
          <i className="bi bi-geo-alt me-1" aria-hidden="true" />
          {geoError}
        </div>
      )}

      <Suspense fallback={<Skeleton height={320} radius={16} />}>
        <LocationPicker
          value={state.location}
          onChange={(location) => dispatch({ type: 'SET_LOCATION', location })}
          height={320}
          label="Your location"
        />
      </Suspense>
      {state.location && (
        <div className="small text-muted-hm">
          <i className="bi bi-pin-map me-1" aria-hidden="true" />
          {state.location.lat.toFixed(5)}, {state.location.lng.toFixed(5)}
        </div>
      )}
      {state.errors.location && <div className="text-danger small">{state.errors.location}</div>}

      {/* Day 6 weather alerts for the chosen point: fog, smog, rain, wind */}
      {state.location && !outside && <WeatherAlerts point={state.location} placeLabel="this spot" compact />}

      <div>
        <label htmlFor="b-address" className="form-label">
          Address or landmark
        </label>
        <textarea
          id="b-address"
          className={`form-control ${state.errors.address ? 'is-invalid' : ''}`}
          rows={2}
          maxLength={ADDRESS_LENGTH.max}
          value={state.address}
          onChange={(event) => dispatch({ type: 'SET_ADDRESS', address: event.target.value })}
          placeholder="e.g. Jinnah Avenue, in front of Centaurus Mall, white car with hazard lights on"
          dir="auto"
        />
        {state.errors.address && <div className="invalid-feedback">{state.errors.address}</div>}
      </div>
    </div>
  )
}
