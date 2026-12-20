// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { lazy, Suspense, useEffect, useState } from 'react'
import { partnersApi } from '../../../../api/partnersApi'
import {
  BATTERY_SERVICES,
  FUEL_LITRES,
  FUEL_TYPES,
  MECHANIC_NOTES,
  MECHANIC_PROBLEMS,
  TUBE_TYPES,
  TYRE_POSITIONS,
  TYRE_PROBLEMS,
} from '../../../../config/booking'
import { Skeleton } from '../../../../components/Skeleton/Skeleton'
import shared from '../../Customer.module.scss'
import styles from '../Booking.module.scss'
import { VoicePanel } from '../VoicePanel'

const LocationPicker = lazy(() => import('../../../../components/LocationPicker/LocationPicker'))

// What the voice answer filled in, in words
const APPLIED_LABEL = {
  vehicle: 'vehicle',
  service: 'service',
  litres: 'litres',
  tyre: 'which tyre',
  problem: 'problem',
  notes: 'description',
  place: 'place',
}

// Who read the sentence (Fix: voice booking adds the offline fallback)
const PROVIDER_LABEL = {
  gemini: 'Gemini AI',
  rules: 'keyword rules',
  offline: 'keyword rules on this device (offline)',
}

// Step 3: the details of the chosen service, typed in OR spoken.
// Each service has different fields (the backend has one DTO per service).
export function DetailsStep({ state, dispatch, vehicle, services, onVoice }) {
  const [mode, setMode] = useState('form') // 'form' | 'voice'
  const service = services.items.find((item) => item.code === state.serviceCode)

  const handleVoice = (intent, text) => {
    onVoice(intent, text)
    if (intent.serviceCode) setMode('form') // show the filled form for review
  }

  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        {/* UI animations: the white pill slides to the chosen tab (Booking.module.scss) */}
        <div
          className={styles.tabs}
          role="tablist"
          aria-label="How to give the details"
          style={{ '--hm-tab-index': mode === 'voice' ? 1 : 0 }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'form'}
            className={`${styles.tab} ${mode === 'form' ? styles.tabActive : ''}`}
            onClick={() => setMode('form')}
          >
            <i className="bi bi-ui-checks me-1" aria-hidden="true" /> Fill in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'voice'}
            className={`${styles.tab} ${mode === 'voice' ? styles.tabActive : ''}`}
            onClick={() => setMode('voice')}
          >
            <i className="bi bi-mic-fill me-1" aria-hidden="true" /> Speak
          </button>
        </div>
        {service && <span className="badge rounded-pill text-bg-primary">{service.name}</span>}
      </div>

      {mode === 'voice' ? (
        <VoicePanel onResult={handleVoice} />
      ) : (
        <>
          {state.voice?.applied.length > 0 && (
            <div className="alert alert-success small mb-0" role="status">
              <i className="bi bi-magic me-1" aria-hidden="true" />
              Filled from your voice: <strong>{state.voice.applied.map((key) => APPLIED_LABEL[key]).join(', ')}</strong>
              . Please check everything before you continue.
              <span className="d-block text-muted-hm mt-1" dir="auto">
                &ldquo;{state.voice.transcript}&rdquo; · understood by{' '}
                {PROVIDER_LABEL[state.voice.intent.provider] ?? 'keyword rules'} (
                {Math.round(state.voice.intent.confidence * 100)}% sure)
              </span>
            </div>
          )}
          <DetailsForm state={state} dispatch={dispatch} vehicle={vehicle} />
        </>
      )}
    </>
  )
}

function DetailsForm({ state, dispatch, vehicle }) {
  const { details, errors } = state
  const set = (field) => (event) => dispatch({ type: 'SET_DETAIL', field, value: event.target.value })

  switch (state.serviceCode) {
    case 'FUEL': {
      const max = Math.min(FUEL_LITRES.max, Number(vehicle?.spec.tankCapacity ?? FUEL_LITRES.max))
      return (
        <div className="d-flex flex-column gap-3">
          <div>
            <label htmlFor="d-litres" className="form-label">
              How many litres?
            </label>
            <div className={styles.litres}>
              <input
                id="d-litres"
                type="range"
                className="form-range flex-grow-1"
                min={FUEL_LITRES.min}
                max={max}
                step={0.5}
                value={details.litres}
                onChange={set('litres')}
                aria-describedby="d-litres-help"
              />
              <output htmlFor="d-litres" className={styles.litresValue}>
                {details.litres} L
              </output>
            </div>
            <div id="d-litres-help" className="form-text">
              {FUEL_LITRES.min} to {max} litres: enough to reach the nearest pump.
            </div>
            {errors.litres && <div className="text-danger small">{errors.litres}</div>}
          </div>
          <div>
            <span className="form-label d-block">Fuel type</span>
            {/* The backend only accepts the vehicle's own fuel, so it is shown, not chosen */}
            <div className={shared.choice} style={{ cursor: 'default' }}>
              <i className="bi bi-fuel-pump-fill text-primary fs-5" aria-hidden="true" />
              <span>
                <span className={shared.choiceTitle}>{FUEL_TYPES[vehicle?.spec.fuelType]}</span>
                <span className={shared.choiceHint}>
                  Your {vehicle?.spec.make} {vehicle?.spec.model} uses{' '}
                  {FUEL_TYPES[vehicle?.spec.fuelType]?.toLowerCase()}.
                </span>
              </span>
            </div>
          </div>
        </div>
      )
    }

    case 'TYRE':
      return (
        <div className="d-flex flex-column gap-3">
          <RadioGroup
            legend="Which tyre?"
            name="tyrePosition"
            options={TYRE_POSITIONS[vehicle?.spec.type ?? 'CAR']}
            value={details.tyrePosition}
            onChange={(value) => dispatch({ type: 'SET_DETAIL', field: 'tyrePosition', value })}
            error={errors.tyrePosition}
          />
          <RadioGroup
            legend="What happened?"
            name="problem"
            options={TYRE_PROBLEMS}
            value={details.problem}
            onChange={(value) => dispatch({ type: 'SET_DETAIL', field: 'problem', value })}
            error={errors.problem}
          />
          <RadioGroup
            legend="Tyre type"
            name="tubeType"
            options={TUBE_TYPES}
            value={details.tubeType}
            onChange={(value) => dispatch({ type: 'SET_DETAIL', field: 'tubeType', value })}
          />
        </div>
      )

    case 'MECHANIC':
      return (
        <div className="d-flex flex-column gap-3">
          <div>
            <label htmlFor="d-problem" className="form-label">
              What kind of problem?
            </label>
            <select
              id="d-problem"
              className={`form-select ${errors.problem ? 'is-invalid' : ''}`}
              value={details.problem}
              onChange={set('problem')}
            >
              <option value="">Choose…</option>
              {MECHANIC_PROBLEMS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {errors.problem && <div className="invalid-feedback">{errors.problem}</div>}
          </div>
          <div>
            <label htmlFor="d-notes" className="form-label">
              Describe it for the mechanic
            </label>
            <textarea
              id="d-notes"
              className={`form-control ${errors.notes ? 'is-invalid' : ''}`}
              rows={3}
              maxLength={MECHANIC_NOTES.max}
              value={details.notes}
              onChange={set('notes')}
              dir="auto"
              placeholder="e.g. The temperature needle went to red and there is steam from the bonnet"
            />
            <div className="form-text text-end">
              {details.notes.trim().length}/{MECHANIC_NOTES.max}
            </div>
            {errors.notes && <div className="invalid-feedback d-block">{errors.notes}</div>}
          </div>
        </div>
      )

    case 'BATTERY':
      return (
        <fieldset>
          <legend className="form-label">What do you need?</legend>
          <div className={shared.choices}>
            {BATTERY_SERVICES.map((option) => (
              <label key={option.value} className={shared.choice}>
                <input
                  type="radio"
                  name="batteryService"
                  className="visually-hidden"
                  checked={details.batteryService === option.value}
                  onChange={() => dispatch({ type: 'SET_DETAIL', field: 'batteryService', value: option.value })}
                />
                <i className="bi bi-battery-charging fs-4 text-success" aria-hidden="true" />
                <span>
                  <span className={shared.choiceTitle}>{option.label}</span>
                  <span className={shared.choiceHint}>{option.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )

    case 'TOWING':
      return <TowingFields details={details} errors={errors} dispatch={dispatch} />

    default:
      return <p className="text-muted-hm mb-0">Choose a service first.</p>
  }
}

// A row of radio "pills" (tyre position, problem...)
function RadioGroup({ legend, name, options, value, onChange, error }) {
  return (
    <fieldset>
      <legend className="form-label">{legend}</legend>
      <div className="d-flex flex-wrap gap-2">
        {options.map((option) => (
          <span key={option.value}>
            <input
              type="radio"
              className="btn-check"
              name={name}
              id={`${name}-${option.value}`}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <label className="btn btn-sm btn-outline-primary" htmlFor={`${name}-${option.value}`}>
              {option.label}
            </label>
          </span>
        ))}
      </div>
      {error && <div className="text-danger small mt-1">{error}</div>}
    </fieldset>
  )
}

// TOWING: where to take the vehicle. Approved workshops (GET /api/partners
// ?type=WORKSHOP) are one-tap choices; any other point can be picked on the map.
function TowingFields({ details, errors, dispatch }) {
  const [workshops, setWorkshops] = useState([])

  useEffect(() => {
    let ignore = false
    partnersApi
      .listApproved('WORKSHOP')
      .then((list) => !ignore && setWorkshops(list))
      .catch(() => {}) // optional help: the map still works without it
    return () => {
      ignore = true
    }
  }, [])

  const chooseWorkshop = (workshop) => {
    dispatch({ type: 'SET_DETAIL', field: 'dropOffAddress', value: `${workshop.businessName}, ${workshop.address}` })
    dispatch({ type: 'SET_DETAIL', field: 'dropOff', value: { lat: Number(workshop.lat), lng: Number(workshop.lng) } })
  }

  return (
    <div className="d-flex flex-column gap-3">
      {workshops.length > 0 && (
        <div>
          <span className="form-label d-block">Approved workshops</span>
          <div className="d-flex flex-wrap gap-2">
            {workshops.map((workshop) => (
              <button
                key={workshop.id}
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={() => chooseWorkshop(workshop)}
              >
                <i className="bi bi-tools me-1" aria-hidden="true" />
                {workshop.businessName} · {workshop.area}
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        <label htmlFor="d-drop" className="form-label">
          Drop-off address
        </label>
        <input
          id="d-drop"
          className={`form-control ${errors.dropOffAddress ? 'is-invalid' : ''}`}
          value={details.dropOffAddress}
          onChange={(event) => dispatch({ type: 'SET_DETAIL', field: 'dropOffAddress', value: event.target.value })}
          maxLength={255}
          placeholder="Capital Auto Care Workshop, I-8 Markaz"
        />
        {errors.dropOffAddress && <div className="invalid-feedback">{errors.dropOffAddress}</div>}
      </div>
      <div>
        <span className="form-label d-block">Drop-off point (search, tap or drag the navy pin)</span>
        <Suspense fallback={<Skeleton height={312} radius={16} />}>
          <LocationPicker
            value={details.dropOff}
            onChange={(value) => dispatch({ type: 'SET_DETAIL', field: 'dropOff', value })}
            // Fix: maps. An empty drop-off address gets the pin's address
            onAddress={(label) => {
              if (!details.dropOffAddress.trim()) {
                dispatch({ type: 'SET_DETAIL', field: 'dropOffAddress', value: label.slice(0, 255) })
              }
            }}
            height={240}
            tone="drop"
            label="Drop-off map"
          />
        </Suspense>
        {errors.dropOff && <div className="text-danger small mt-1">{errors.dropOff}</div>}
      </div>
    </div>
  )
}
