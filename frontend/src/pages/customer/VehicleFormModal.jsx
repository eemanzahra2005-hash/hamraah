// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { getErrorMessage } from '../../api/errors'
import { vehiclesApi } from '../../api/vehiclesApi'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { Modal } from '../../components/Modal/Modal'
import { FUEL_TYPES } from '../../config/booking'
import { createVehicle, updateVehicle } from '../../features/vehicles/vehiclesSlice'
import { useToast } from '../../hooks/useToast'
import { normalisePlate, VEHICLE_YEAR, validateVehicle } from '../../utils/validators'

const EMPTY = { type: 'CAR', specId: '', year: '', plateNumber: '', colour: '' }

// The form's starting values: empty to add, the vehicle's values to edit
const formFor = (vehicle) =>
  vehicle
    ? {
        type: vehicle.spec.type,
        specId: vehicle.spec.id,
        year: String(vehicle.year),
        plateNumber: vehicle.plateNumber,
        colour: vehicle.colour,
      }
    : EMPTY

// Add or edit a vehicle. A CONTROLLED form: every input's value comes from
// React state and every keystroke goes through onChange, so React always
// knows the form's data (and can validate it live).
// vehicle = null -> add; a vehicle -> edit
// onSaved(savedVehicle) is optional (the booking wizard selects a new vehicle)
export function VehicleFormModal({ show, vehicle, onClose, onSaved }) {
  const dispatch = useDispatch()
  const toast = useToast()
  const [specs, setSpecs] = useState([])
  const [specsError, setSpecsError] = useState(null)
  const [form, setForm] = useState(() => formFor(vehicle))
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState(false)
  const [saving, setSaving] = useState(false)

  // Fill the form each time it OPENS (empty to add, the vehicle to edit).
  // React's "adjust state when a prop changes" pattern: compared during
  // render, so the first paint already shows the right values (an effect
  // would paint the old form first, then fix it).
  const openedFor = show ? (vehicle?.id ?? 'new') : null
  const [filledFor, setFilledFor] = useState(openedFor)
  if (openedFor !== filledFor) {
    setFilledFor(openedFor)
    if (openedFor) {
      setForm(formFor(vehicle))
      setErrors({})
      setTouched(false)
    }
  }

  // The car and bike catalogue (public route), loaded once when first opened
  useEffect(() => {
    if (!show || specs.length > 0) return undefined
    let ignore = false // the modal closed before the answer came
    vehiclesApi
      .specs()
      .then((list) => !ignore && setSpecs(list))
      .catch((error) => !ignore && setSpecsError(getErrorMessage(error)))
    return () => {
      ignore = true
    }
  }, [show, specs.length])

  const update = (field, value) => {
    const next = { ...form, [field]: value }
    // Switching car <-> bike clears a model of the other type
    if (field === 'type') next.specId = ''
    setForm(next)
    if (touched) setErrors(validateVehicle(next))
  }

  const submit = async (event) => {
    event.preventDefault()
    setTouched(true)
    const found = validateVehicle(form)
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const body = {
      specId: form.specId,
      year: Number(form.year),
      plateNumber: normalisePlate(form.plateNumber),
      colour: form.colour.trim(),
    }
    setSaving(true)
    try {
      // .unwrap() turns the thunk's result back into a normal promise:
      // the value on success, a thrown error (our rejectWithValue) on failure
      const saved = vehicle
        ? await dispatch(updateVehicle({ id: vehicle.id, body })).unwrap()
        : await dispatch(createVehicle(body)).unwrap()
      onSaved?.(saved)
      toast.success(
        `${body.plateNumber} was ${vehicle ? 'updated' : 'added'}.`,
        vehicle ? 'Vehicle updated' : 'Vehicle added',
      )
      onClose()
    } catch (error) {
      setErrors(error.fieldErrors ?? {})
      // 409 = this plate is already registered
      toast.error(error.message ?? 'Could not save the vehicle.')
    } finally {
      setSaving(false)
    }
  }

  const options = specs.filter((spec) => spec.type === form.type)
  const chosen = specs.find((spec) => spec.id === form.specId)

  return (
    <Modal
      show={show}
      title={vehicle ? 'Edit vehicle' : 'Add a vehicle'}
      icon={form.type === 'BIKE' ? 'bi-bicycle' : 'bi-car-front-fill'}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <LoadingButton type="submit" form="vehicle-form" loading={saving} loadingText="Saving…">
            {vehicle ? 'Save changes' : 'Add vehicle'}
          </LoadingButton>
        </>
      }
    >
      <form id="vehicle-form" noValidate onSubmit={submit} className="d-flex flex-column gap-3">
        <div className="btn-group w-100" role="group" aria-label="Vehicle type">
          {['CAR', 'BIKE'].map((type) => (
            <button
              key={type}
              type="button"
              className={`btn ${form.type === type ? 'btn-primary' : 'btn-outline-primary'}`}
              aria-pressed={form.type === type}
              onClick={() => update('type', type)}
            >
              <i className={`bi ${type === 'CAR' ? 'bi-car-front-fill' : 'bi-bicycle'} me-1`} aria-hidden="true" />
              {type === 'CAR' ? 'Car' : 'Motorbike'}
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="v-spec" className="form-label">
            Make and model
          </label>
          <select
            id="v-spec"
            className={`form-select ${errors.specId ? 'is-invalid' : ''}`}
            value={form.specId}
            onChange={(event) => update('specId', event.target.value)}
            aria-describedby="v-spec-help"
          >
            <option value="">{specs.length ? 'Choose…' : 'Loading the catalogue…'}</option>
            {options.map((spec) => (
              <option key={spec.id} value={spec.id}>
                {spec.make} {spec.model} ({spec.engineCc} cc)
              </option>
            ))}
          </select>
          {errors.specId && <div className="invalid-feedback">{errors.specId}</div>}
          {specsError && <div className="text-danger small mt-1">{specsError}</div>}
          {chosen && (
            <div id="v-spec-help" className="form-text">
              {FUEL_TYPES[chosen.fuelType]} · {chosen.tankCapacity} L tank · tyres {chosen.tyreSize}
            </div>
          )}
        </div>

        <div className="row g-3">
          <div className="col-sm-6">
            <label htmlFor="v-plate" className="form-label">
              Number plate
            </label>
            <input
              id="v-plate"
              className={`form-control text-uppercase ${errors.plateNumber ? 'is-invalid' : ''}`}
              value={form.plateNumber}
              onChange={(event) => update('plateNumber', event.target.value)}
              placeholder="ICT-1234"
              maxLength={20}
              autoComplete="off"
            />
            {errors.plateNumber && <div className="invalid-feedback">{errors.plateNumber}</div>}
          </div>
          <div className="col-sm-6">
            <label htmlFor="v-year" className="form-label">
              Model year
            </label>
            <input
              id="v-year"
              type="number"
              inputMode="numeric"
              className={`form-control ${errors.year ? 'is-invalid' : ''}`}
              value={form.year}
              onChange={(event) => update('year', event.target.value)}
              min={VEHICLE_YEAR.min}
              max={VEHICLE_YEAR.max}
              placeholder="2021"
            />
            {errors.year && <div className="invalid-feedback">{errors.year}</div>}
          </div>
        </div>

        <div>
          <label htmlFor="v-colour" className="form-label">
            Colour
          </label>
          <input
            id="v-colour"
            className={`form-control ${errors.colour ? 'is-invalid' : ''}`}
            value={form.colour}
            onChange={(event) => update('colour', event.target.value)}
            placeholder="White"
            maxLength={30}
          />
          {errors.colour && <div className="invalid-feedback">{errors.colour}</div>}
        </div>
      </form>
    </Modal>
  )
}
