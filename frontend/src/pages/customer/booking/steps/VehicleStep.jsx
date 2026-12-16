// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { EmptyState } from '../../../../components/EmptyState/EmptyState'
import { Skeleton } from '../../../../components/Skeleton/Skeleton'
import { FUEL_TYPES } from '../../../../config/booking'
import shared from '../../Customer.module.scss'
import { VoicePanel } from '../VoicePanel'

// Step 1: which car or bike needs help (from the Redux vehicles slice).
// Customers in a hurry can open "Book by voice" here and skip ahead.
// voiceFirst: opened from the dashboard's "Book by voice" button
export function VehicleStep({ state, dispatch, vehicles, loading, onAddVehicle, onVoice, voiceFirst = false }) {
  const [showVoice, setShowVoice] = useState(voiceFirst)

  if (loading) {
    return (
      <div className={shared.choices} aria-busy="true">
        {[1, 2].map((key) => (
          <Skeleton key={key} height={76} radius={16} />
        ))}
      </div>
    )
  }

  if (vehicles.length === 0) {
    return (
      <EmptyState
        compact
        icon="bi-car-front"
        title="Add your vehicle first"
        message="We need to know the vehicle to bring the right fuel, tyre size and tools."
        action={
          <button type="button" className="btn btn-primary" onClick={onAddVehicle}>
            <i className="bi bi-plus-lg me-1" aria-hidden="true" /> Add a vehicle
          </button>
        }
      />
    )
  }

  return (
    <>
      <fieldset>
        <legend className="visually-hidden">Vehicle</legend>
        <div className={shared.choices}>
          {vehicles.map((vehicle) => (
            <label key={vehicle.id} className={shared.choice}>
              <input
                type="radio"
                name="vehicle"
                className="visually-hidden"
                value={vehicle.id}
                checked={state.vehicleId === vehicle.id}
                onChange={() => dispatch({ type: 'SET_VEHICLE', vehicleId: vehicle.id })}
              />
              <span className="icon-tile">
                <i
                  className={`bi ${vehicle.spec.type === 'BIKE' ? 'bi-bicycle' : 'bi-car-front-fill'}`}
                  aria-hidden="true"
                />
              </span>
              <span className="min-w-0">
                <span className={shared.choiceTitle}>
                  {vehicle.spec.make} {vehicle.spec.model}
                </span>
                <span className={shared.choiceHint}>
                  {vehicle.plateNumber} · {FUEL_TYPES[vehicle.spec.fuelType]}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {state.errors.vehicleId && <div className="text-danger small">{state.errors.vehicleId}</div>}

      <div className="d-flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onAddVehicle}>
          <i className="bi bi-plus-lg me-1" aria-hidden="true" /> Another vehicle
        </button>
        <button
          type="button"
          className="btn btn-sm btn-outline-primary"
          onClick={() => setShowVoice((open) => !open)}
          aria-expanded={showVoice}
        >
          <i className="bi bi-mic-fill me-1" aria-hidden="true" /> {showVoice ? 'Hide voice booking' : 'Book by voice'}
        </button>
      </div>

      {showVoice && <VoicePanel onResult={onVoice} />}
    </>
  )
}
