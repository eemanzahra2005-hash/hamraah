// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { lazy, Suspense, useState } from 'react'
import { Skeleton } from '../../../../components/Skeleton/Skeleton'
import { WeatherAlerts } from '../../../../components/WeatherAlerts/WeatherAlerts'
import { ADDRESS_LENGTH } from '../../../../config/booking'
import { isInServiceArea } from '../../../../utils/validators'

// React.lazy: Leaflet is only downloaded when this step is opened
const LocationPicker = lazy(() => import('../../../../components/LocationPicker/LocationPicker'))

// The picker's own height plus its search row and address line: the
// placeholder has the same size, so nothing jumps when the map arrives
const PICKER_HEIGHT = 320

// Step 4: where the customer is. "Use my location", search a place, or tap
// the map, then drag the pin to adjust (all inside LocationPicker).
// The address box adds a landmark, because a GPS point alone is hard to
// find at night on a busy road. Fix: maps: the address of the pin can be
// copied into it with one click, and a place heard by voice booking is
// put into the search box.
export function LocationStep({ state, dispatch }) {
  const [pinAddress, setPinAddress] = useState(null)
  const outside = state.location && !isInServiceArea(state.location.lat, state.location.lng)
  const canUseAddress = pinAddress && state.address.trim() !== pinAddress

  return (
    <div className="d-flex flex-column gap-3">
      <Suspense fallback={<Skeleton height={PICKER_HEIGHT + 72} radius={16} />}>
        <LocationPicker
          value={state.location}
          onChange={(location) => dispatch({ type: 'SET_LOCATION', location })}
          onAddress={setPinAddress}
          searchHint={state.voice?.intent?.placeText ?? ''}
          height={PICKER_HEIGHT}
          label="Your location"
        />
      </Suspense>
      {state.errors.location && <div className="text-danger small">{state.errors.location}</div>}

      {/* Day 6 weather alerts for the chosen point: fog, smog, rain, wind */}
      {state.location && !outside && <WeatherAlerts point={state.location} placeLabel="this spot" compact />}

      <div>
        <div className="d-flex flex-wrap align-items-baseline justify-content-between gap-2">
          <label htmlFor="b-address" className="form-label">
            Address or landmark
          </label>
          {canUseAddress && (
            <button
              type="button"
              className="btn btn-link btn-sm p-0 mb-2 text-start"
              onClick={() => dispatch({ type: 'SET_ADDRESS', address: pinAddress.slice(0, ADDRESS_LENGTH.max) })}
            >
              <i className="bi bi-arrow-down-short" aria-hidden="true" /> Use the pin&rsquo;s address
            </button>
          )}
        </div>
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
