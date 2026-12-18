// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { serviceStyle } from '../../config/services'
import { PROVIDER_VEHICLE_TYPES } from '../../utils/validators'
import shared from '../customer/Customer.module.scss'

// Day 10: the two parts of a provider's work details, shared by the
// onboarding wizard (one step each) and the profile page (one form).
// Both are CONTROLLED: the parent owns the values and the errors.

// The service types (GET /api/service-types) as tick boxes.
// Fuel is only possible for riders of a petrol pump (hasPump).
export function ServicesPicker({ options, value, onChange, error, hasPump }) {
  const toggle = (code) => onChange(value.includes(code) ? value.filter((item) => item !== code) : [...value, code])
  return (
    <fieldset>
      <legend className="form-label fw-semibold fs-6">Services you offer</legend>
      <div className={shared.choices} role="group" aria-describedby="services-help">
        {options.map((service) => {
          const style = serviceStyle(service.code)
          const fuelLocked = service.code === 'FUEL' && !hasPump && !value.includes('FUEL')
          const checked = value.includes(service.code)
          return (
            // :has(input:checked) in the CSS highlights a ticked card
            <label key={service.code} className={shared.choice}>
              <input
                type="checkbox"
                className="form-check-input me-2"
                checked={checked}
                disabled={fuelLocked}
                onChange={() => toggle(service.code)}
              />
              <i className={`bi ${style.icon} me-1`} style={{ color: style.color }} aria-hidden="true" />
              <span>
                <span className={shared.choiceTitle}>{service.name}</span>
                {fuelLocked && <span className={shared.choiceHint}>Petrol pump riders only</span>}
              </span>
            </label>
          )
        })}
      </div>
      {error ? (
        <div id="services-help" className="invalid-feedback d-block">
          {error}
        </div>
      ) : (
        <div id="services-help" className="form-text">
          You only get job offers for the services you tick.
        </div>
      )}
    </fieldset>
  )
}

// Vehicle type, number plate and make/model
export function VehicleFields({ form, errors, onField }) {
  return (
    <div className="row g-3">
      <div className="col-md-4">
        <label htmlFor="vehicle-type" className="form-label">
          Vehicle type
        </label>
        <select
          id="vehicle-type"
          className={`form-select ${errors.vehicleType ? 'is-invalid' : ''}`}
          value={form.vehicleType}
          onChange={onField('vehicleType')}
        >
          <option value="">Choose…</option>
          {PROVIDER_VEHICLE_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </select>
        {errors.vehicleType && <div className="invalid-feedback">{errors.vehicleType}</div>}
      </div>
      <div className="col-md-4">
        <label htmlFor="vehicle-number" className="form-label">
          Number plate
        </label>
        <input
          id="vehicle-number"
          className={`form-control text-uppercase ${errors.vehicleNumber ? 'is-invalid' : ''}`}
          value={form.vehicleNumber}
          onChange={onField('vehicleNumber')}
          placeholder="ICT-1234"
          maxLength={20}
          autoComplete="off"
        />
        {errors.vehicleNumber ? (
          <div className="invalid-feedback">{errors.vehicleNumber}</div>
        ) : (
          <div className="form-text">Customers check it when you arrive.</div>
        )}
      </div>
      <div className="col-md-4">
        <label htmlFor="vehicle-model" className="form-label">
          Make and model
        </label>
        <input
          id="vehicle-model"
          className={`form-control ${errors.vehicleModel ? 'is-invalid' : ''}`}
          value={form.vehicleModel}
          onChange={onField('vehicleModel')}
          placeholder="Honda CG 125"
          maxLength={60}
        />
        {errors.vehicleModel && <div className="invalid-feedback">{errors.vehicleModel}</div>}
      </div>
    </div>
  )
}
