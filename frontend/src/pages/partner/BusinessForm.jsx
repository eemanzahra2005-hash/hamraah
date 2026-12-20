// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { lazy, Suspense, useEffect, useState } from 'react'
import { serviceTypesApi } from '../../api/serviceTypesApi'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { Icon3D } from '../../components/Icon3D/Icon3D'
import { serviceStyle } from '../../config/services'
import { useGeolocation } from '../../hooks/useGeolocation'
import { useToast } from '../../hooks/useToast'
import { humanize } from '../../utils/format'
import { isInServiceArea } from '../../utils/validators'
import shared from '../customer/Customer.module.scss'
import styles from './Partner.module.scss'
import { REQUIRED_SERVICE, SERVICES_BY_TYPE, typeInfo } from './partnerConfig'

// Leaflet (~150 kB) is only downloaded when a map is really shown
const LocationPicker = lazy(() => import('../../components/LocationPicker/LocationPicker'))

// Day 11: the three parts of a business, shared by the onboarding wizard
// (one step each) and the business profile (one page). All CONTROLLED:
// the parent owns the values and the errors.

// ---------- 1. Business details (type shown, never editable) ----------
export function DetailsFields({ form, errors, onField, type }) {
  const info = typeInfo(type)
  return (
    <div className="row g-3">
      <div className="col-12">
        <span className="form-label d-block" id="business-type-label">
          Business type
        </span>
        <div className={styles.typeCard} role="group" aria-labelledby="business-type-label">
          <span className="icon-tile">
            <i className={`bi ${info.icon}`} aria-hidden="true" />
          </span>
          <div>
            <strong>{info.label}</strong>
            <span className="d-block small text-muted-hm">
              <i className="bi bi-lock-fill me-1" aria-hidden="true" />
              {info.locked}
            </span>
          </div>
        </div>
      </div>
      <div className="col-md-6">
        <label htmlFor="biz-name" className="form-label">
          Business name
        </label>
        <input
          id="biz-name"
          className={`form-control ${errors.businessName ? 'is-invalid' : ''}`}
          value={form.businessName}
          onChange={onField('businessName')}
          maxLength={120}
          autoComplete="organization"
        />
        {errors.businessName && <div className="invalid-feedback">{errors.businessName}</div>}
      </div>
      <div className="col-md-6">
        <label htmlFor="biz-phone" className="form-label">
          Business phone
        </label>
        <input
          id="biz-phone"
          type="tel"
          inputMode="tel"
          className={`form-control ${errors.businessPhone ? 'is-invalid' : ''}`}
          value={form.businessPhone}
          onChange={onField('businessPhone')}
          maxLength={14}
          placeholder="051-2870101"
        />
        {errors.businessPhone ? (
          <div className="invalid-feedback">{errors.businessPhone}</div>
        ) : (
          <div className="form-text">Shown to customers on the map. A landline or a mobile number.</div>
        )}
      </div>
      <div className="col-md-4">
        <label htmlFor="biz-area" className="form-label">
          Sector / area
        </label>
        <input
          id="biz-area"
          className={`form-control ${errors.area ? 'is-invalid' : ''}`}
          value={form.area}
          onChange={onField('area')}
          maxLength={80}
          placeholder="I-10"
        />
        {errors.area && <div className="invalid-feedback">{errors.area}</div>}
      </div>
      <div className="col-md-8">
        <label htmlFor="biz-address" className="form-label">
          Full address
        </label>
        <input
          id="biz-address"
          className={`form-control ${errors.address ? 'is-invalid' : ''}`}
          value={form.address}
          onChange={onField('address')}
          maxLength={255}
          placeholder="I-10 Markaz, Islamabad"
          autoComplete="street-address"
        />
        {errors.address && <div className="invalid-feedback">{errors.address}</div>}
      </div>
    </div>
  )
}

// ---------- 2. Location on the map ----------
export function LocationField({ value, onChange, error }) {
  const toast = useToast()
  const geo = useGeolocation()

  // "Use my location": ask the browser (after a click, as browsers want),
  // then keep the point only if it is inside the service area
  const locate = async () => {
    const point = await geo.locate()
    if (!point) return // geo.error explains why
    if (isInServiceArea(point.lat, point.lng)) onChange({ lat: point.lat, lng: point.lng })
    else toast.warning('You seem to be outside Islamabad/Rawalpindi. Please pick the point on the map.')
  }

  return (
    <div>
      <div className={styles.mapTools}>
        <span className="form-label mb-0">Where customers and riders find you</span>
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={locate} disabled={geo.loading}>
          {geo.loading ? (
            <span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />
          ) : (
            <i className="bi bi-crosshair me-1" aria-hidden="true" />
          )}
          Use my location
        </button>
      </div>
      <Suspense fallback={<Skeleton className={styles.mapPlaceholder} />}>
        <LocationPicker value={value} onChange={onChange} label="Business location" />
      </Suspense>
      <div className={`mt-2 ${styles.coords}`}>
        {value ? (
          <>
            <i className="bi bi-geo-alt-fill text-primary me-1" aria-hidden="true" />
            {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
          </>
        ) : (
          'Click the map where your pump or workshop is, or drag the pin.'
        )}
      </div>
      {geo.error && <div className="form-text text-danger">{geo.error}</div>}
      {error && <div className="invalid-feedback d-block">{error}</div>}
    </div>
  )
}

// ---------- 3. Services offered (only those that fit the type) ----------
export function ServicesField({ type, value, onChange, error }) {
  // GET /service-types for the names and the admin's on/off switch.
  // If it fails, the codes are still shown (the backend checks anyway).
  const [catalogue, setCatalogue] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    serviceTypesApi
      .list(controller.signal)
      .then(setCatalogue)
      .catch(() => {
        if (!controller.signal.aborted) setCatalogue([])
      })
    return () => controller.abort()
  }, [])

  if (catalogue === null) return <Skeleton height={120} />

  const required = REQUIRED_SERVICE[type]
  const options = (SERVICES_BY_TYPE[type] ?? []).map((code) => {
    const row = catalogue.find((service) => service.code === code)
    return { code, name: row?.name ?? humanize(code), off: row?.isActive === false }
  })
  const toggle = (code) => onChange(value.includes(code) ? value.filter((item) => item !== code) : [...value, code])

  return (
    <fieldset>
      <legend className="form-label fw-semibold fs-6">Services you offer</legend>
      <div className={shared.choices} role="group" aria-describedby="partner-services-help">
        {options.map((service) => {
          const style = serviceStyle(service.code)
          const checked = value.includes(service.code)
          const locked = service.code === required // a pump always delivers fuel
          return (
            // :has(input:checked) in the CSS highlights a ticked card
            <label key={service.code} className={shared.choice}>
              <input
                type="checkbox"
                className="form-check-input me-2"
                checked={checked}
                disabled={locked || (service.off && !checked)}
                onChange={() => toggle(service.code)}
              />
              <Icon3D name={style.icon3d} size={26} float={false} className="me-2" />
              <span>
                <span className={shared.choiceTitle}>{service.name}</span>
                {locked && <span className={shared.choiceHint}>Always on for a petrol pump</span>}
                {service.off && <span className={shared.choiceHint}>Switched off by Hamraah for now</span>}
              </span>
            </label>
          )
        })}
      </div>
      {error ? (
        <div id="partner-services-help" className="invalid-feedback d-block">
          {error}
        </div>
      ) : (
        <div id="partner-services-help" className="form-text">
          {type === 'PETROL_PUMP'
            ? 'Your riders deliver fuel from this pump; tyre and battery help are optional.'
            : 'A workshop repairs: fuel delivery is only for petrol pumps.'}
        </div>
      )}
    </fieldset>
  )
}
