// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useSearchParams } from 'react-router-dom'
import { partnersApi } from '../../api/partnersApi'
import { serviceTypesApi } from '../../api/serviceTypesApi'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { PasswordInput } from '../../components/PasswordInput/PasswordInput'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { Icon3D } from '../../components/Icon3D/Icon3D'
import { serviceStyle } from '../../config/services'
import { clearAuthError, register, selectAuth } from '../../features/auth/authSlice'
import { useGeolocation } from '../../hooks/useGeolocation'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useToast } from '../../hooks/useToast'
import { AuthLayout } from '../../layouts/AuthLayout'
import {
  formatCnic,
  isInServiceArea,
  normalisePhone,
  PARTNER_TYPES,
  passwordChecks,
  PROVIDER_VEHICLE_TYPES,
  SUPPORTED_CITIES,
  validateRegister,
} from '../../utils/validators'
import styles from './Auth.module.scss'

// Leaflet is only downloaded when the Partner form shows the map
const LocationPicker = lazy(() => import('../../components/LocationPicker/LocationPicker'))

// The 3 sign-up roles. ADMIN is never offered: admins are created by the seed.
const ROLE_OPTIONS = [
  { value: 'CUSTOMER', label: 'Customer', hint: 'I need roadside help', icon: 'bi-car-front-fill' },
  { value: 'PROVIDER', label: 'Field Provider', hint: 'I deliver fuel or fix vehicles', icon: 'bi-tools' },
  { value: 'PARTNER', label: 'Partner', hint: 'I own a petrol pump or workshop', icon: 'bi-shop' },
]

const EMPTY_FORM = {
  // RegisterDto (every role)
  name: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '', // checked here only, never sent
  city: 'Islamabad',
  // RegisterProviderDto
  services: [],
  vehicleType: 'BIKE',
  cnicNumber: '',
  partnerId: '',
  // RegisterPartnerDto
  businessName: '',
  type: 'PETROL_PUMP',
  area: '',
  address: '',
  businessPhone: '',
  lat: null,
  lng: null,
}

// Builds the request body with ONLY the fields of the role's DTO. The
// backend's ValidationPipe has forbidNonWhitelisted: any extra field (even
// confirmPassword) would be rejected with 400.
function buildBody(form, role) {
  const body = {
    name: form.name.trim(),
    email: form.email.trim().toLowerCase(),
    phone: normalisePhone(form.phone),
    password: form.password,
    city: form.city,
  }
  if (role === 'PROVIDER') {
    Object.assign(body, {
      services: form.services,
      vehicleType: form.vehicleType,
      cnicNumber: form.cnicNumber,
    })
    if (form.partnerId) body.partnerId = form.partnerId // optional
  }
  if (role === 'PARTNER') {
    Object.assign(body, {
      businessName: form.businessName.trim(),
      type: form.type,
      area: form.area.trim(),
      address: form.address.trim(),
      lat: Number(form.lat.toFixed(6)),
      lng: Number(form.lng.toFixed(6)),
    })
    if (form.businessPhone.trim()) body.businessPhone = normalisePhone(form.businessPhone)
  }
  return body
}

export default function Register() {
  const dispatch = useDispatch()
  const toast = useToast()
  const { status, error } = useSelector(selectAuth)
  const [searchParams] = useSearchParams()
  useDocumentTitle('Create an account')

  // ?role=PROVIDER (from the landing page CTA) preselects the role
  const roleParam = searchParams.get('role')?.toUpperCase()
  const [role, setRole] = useState(ROLE_OPTIONS.some((r) => r.value === roleParam) ? roleParam : 'CUSTOMER')
  const [form, setForm] = useState(EMPTY_FORM)
  const [touched, setTouched] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [serverErrors, setServerErrors] = useState({})

  // Lists for the provider form, loaded from the API once
  const [serviceTypes, setServiceTypes] = useState(null)
  const [partners, setPartners] = useState(null)
  const [listsError, setListsError] = useState('')

  const geo = useGeolocation()
  const loading = status === 'loading'
  const errors = validateRegister(form, role)

  // An error is shown when: the field was left (touched) or the form was
  // submitted; a server error for the field is shown until it is edited.
  const fieldError = (field) => ((submitted || touched[field]) && errors[field]) || serverErrors[field]

  useEffect(() => () => dispatch(clearAuthError()), [dispatch])

  // Provider form needs GET /service-types and GET /partners (approved only)
  useEffect(() => {
    if (role !== 'PROVIDER' || serviceTypes) return undefined
    const controller = new AbortController()
    Promise.all([serviceTypesApi.list(controller.signal), partnersApi.listApproved()])
      .then(([types, approvedPartners]) => {
        setServiceTypes(types)
        setPartners(approvedPartners)
      })
      .catch(() => {
        if (!controller.signal.aborted) setListsError('Could not load services and partners. Is the backend running?')
      })
    return () => controller.abort()
  }, [role, serviceTypes])

  // A fuel rider must work for a petrol pump: hide workshops when FUEL is ticked
  const partnerOptions = useMemo(() => {
    if (!partners) return []
    return form.services.includes('FUEL') ? partners.filter((p) => p.type === 'PETROL_PUMP') : partners
  }, [partners, form.services])

  // ---------- Change handlers (controlled inputs) ----------
  const update = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }))
    if (serverErrors[name]) setServerErrors(({ [name]: _removed, ...rest }) => rest)
  }

  const handleChange = (event) => update(event.target.name, event.target.value)
  const handleBlur = (event) => setTouched((current) => ({ ...current, [event.target.name]: true }))

  const toggleService = (code) => {
    const services = form.services.includes(code) ? form.services.filter((c) => c !== code) : [...form.services, code]
    update('services', services)
    setTouched((current) => ({ ...current, services: true }))
    // A workshop is no longer allowed once FUEL is chosen
    const chosen = partners?.find((p) => p.id === form.partnerId)
    if (services.includes('FUEL') && chosen && chosen.type !== 'PETROL_PUMP') update('partnerId', '')
  }

  const pickLocation = ({ lat, lng }) => {
    setForm((current) => ({ ...current, lat, lng }))
    setTouched((current) => ({ ...current, location: true }))
    if (serverErrors.lat || serverErrors.lng) setServerErrors(({ lat: _a, lng: _b, ...rest }) => rest)
  }

  // "Use my location": ask the browser, then put the point on the map if it
  // is inside the service area
  const locateBusiness = async () => {
    const point = await geo.locate()
    if (!point) return // geo.error explains why
    if (isInServiceArea(point.lat, point.lng)) {
      pickLocation(point)
    } else {
      toast.warning('You seem to be outside Islamabad/Rawalpindi. Please pick the location on the map.')
    }
  }

  const changeRole = (value) => {
    setRole(value)
    setSubmitted(false)
    setServerErrors({})
    dispatch(clearAuthError())
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length > 0) {
      // Move the keyboard / screen reader to the first wrong field
      const first = document.querySelector('[aria-invalid="true"]')
      first?.focus()
      return
    }

    const result = await dispatch(register({ role, body: buildBody(form, role) }))
    if (register.fulfilled.match(result)) {
      const firstName = result.payload.name.split(' ')[0]
      if (role === 'CUSTOMER') {
        toast.success(`Welcome to Hamraah, ${firstName}! Add your vehicle to book faster.`, 'Account created')
      } else if (role === 'PROVIDER') {
        // Day 10: the dashboard sends a new provider to the onboarding wizard
        toast.success('Add your vehicle and upload 4 documents; then an admin reviews them.', 'Account created')
      } else {
        toast.success(
          'An admin will review your details. Upload your documents from the dashboard.',
          'Application received',
        )
      }
      // GuestRoute now sees the user and redirects to the role's dashboard
    } else {
      setServerErrors(result.payload?.fieldErrors ?? {})
    }
  }

  // Shared markup for a text input + its error (or a help line)
  const textField = (name, label, props = {}, help = '') => (
    <div>
      <label htmlFor={name} className="form-label">
        {label}
      </label>
      <input
        id={name}
        name={name}
        className={`form-control ${fieldError(name) ? 'is-invalid' : ''}`}
        value={form[name]}
        onChange={handleChange}
        onBlur={handleBlur}
        aria-invalid={Boolean(fieldError(name)) || undefined}
        aria-describedby={`${name}-help`}
        disabled={loading}
        {...props}
      />
      {fieldError(name) ? (
        <div id={`${name}-help`} className="invalid-feedback d-block">
          {fieldError(name)}
        </div>
      ) : (
        help && (
          <div id={`${name}-help`} className="form-text">
            {help}
          </div>
        )
      )}
    </div>
  )

  return (
    <AuthLayout title="Create your account" subtitle="Free to join. Takes less than a minute." wide>
      {error && (
        <div
          className={`alert ${error.status === 429 ? 'alert-warning' : 'alert-danger'} ${styles.alert}`}
          role="alert"
        >
          <i
            className={`bi ${error.status === 429 ? 'bi-hourglass-split' : 'bi-exclamation-octagon-fill'}`}
            aria-hidden="true"
          />
          <span>{error.message}</span>
        </div>
      )}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {/* ---------- 1. Role ---------- */}
        {/* fieldset + legend: screen readers announce "I am joining as" for the 3 radios */}
        <fieldset className={styles.roleFieldset}>
          <legend className="form-label">I am joining as</legend>
          <div className={styles.roles}>
            {ROLE_OPTIONS.map((option) => (
              <label key={option.value} className={styles.roleCard}>
                <input
                  type="radio"
                  name="role"
                  value={option.value}
                  checked={role === option.value}
                  onChange={() => changeRole(option.value)}
                  disabled={loading}
                />
                <span className={styles.roleIcon}>
                  <i className={`bi ${option.icon}`} aria-hidden="true" />
                </span>
                <span>
                  <span className={styles.roleName}>{option.label}</span>
                  <span className={`d-block ${styles.roleHint}`}>{option.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {/* ---------- 2. Account (every role) ---------- */}
        <section className={styles.group} aria-labelledby="account-title">
          <h2 id="account-title" className={styles.groupTitle}>
            <i className="bi bi-person-circle" aria-hidden="true" /> Your details
          </h2>
          {textField('name', 'Full name', { autoComplete: 'name', placeholder: 'Ayesha Khan', maxLength: 100 })}
          <div className="row g-3">
            <div className="col-sm-6">
              {textField('email', 'Email address', {
                type: 'email',
                autoComplete: 'email',
                placeholder: 'you@example.com',
              })}
            </div>
            <div className="col-sm-6">
              {textField(
                'phone',
                'Mobile number',
                { type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '0300-1234567' },
                'Pakistani mobile, 03XX-XXXXXXX',
              )}
            </div>
          </div>
          <div>
            <label htmlFor="city" className="form-label">
              City
            </label>
            <select
              id="city"
              name="city"
              className={`form-select ${fieldError('city') ? 'is-invalid' : ''}`}
              value={form.city}
              onChange={handleChange}
              disabled={loading}
            >
              {SUPPORTED_CITIES.map((city) => (
                <option key={city}>{city}</option>
              ))}
            </select>
            {fieldError('city') && <div className="invalid-feedback d-block">{fieldError('city')}</div>}
          </div>
          <div className="row g-3">
            <div className="col-sm-6">
              <label htmlFor="password" className="form-label">
                Password
              </label>
              <PasswordInput
                id="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                onBlur={handleBlur}
                invalid={Boolean(fieldError('password'))}
                autoComplete="new-password"
                placeholder="8+ characters"
                describedBy="password-help password-rules"
                disabled={loading}
              />
              {fieldError('password') && (
                <div id="password-help" className="invalid-feedback d-block">
                  {fieldError('password')}
                </div>
              )}
              <ul id="password-rules" className={styles.checks}>
                {passwordChecks(form.password).map((check) => (
                  <li key={check.label} className={check.ok ? styles.checkOk : ''}>
                    <i className={`bi ${check.ok ? 'bi-check-circle-fill' : 'bi-circle'}`} aria-hidden="true" />
                    {check.label}
                  </li>
                ))}
              </ul>
            </div>
            <div className="col-sm-6">
              <label htmlFor="confirmPassword" className="form-label">
                Confirm password
              </label>
              <PasswordInput
                id="confirmPassword"
                name="confirmPassword"
                value={form.confirmPassword}
                onChange={handleChange}
                onBlur={handleBlur}
                invalid={Boolean(fieldError('confirmPassword'))}
                autoComplete="new-password"
                placeholder="Type it again"
                describedBy="confirmPassword-help"
                disabled={loading}
              />
              {fieldError('confirmPassword') && (
                <div id="confirmPassword-help" className="invalid-feedback d-block">
                  {fieldError('confirmPassword')}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ---------- 3a. Provider details ---------- */}
        {role === 'PROVIDER' && (
          <section className={styles.group} aria-labelledby="work-title">
            <h2 id="work-title" className={styles.groupTitle}>
              <i className="bi bi-tools" aria-hidden="true" /> Your work
            </h2>

            {listsError && <div className="alert alert-danger mb-0">{listsError}</div>}

            <div>
              <span className="form-label d-block" id="services-label">
                Services you offer
              </span>
              <div className={styles.chips} role="group" aria-labelledby="services-label">
                {serviceTypes
                  ? serviceTypes.map((service) => (
                      <label key={service.code} className={styles.chip}>
                        <input
                          type="checkbox"
                          checked={form.services.includes(service.code)}
                          onChange={() => toggleService(service.code)}
                          aria-invalid={Boolean(fieldError('services')) || undefined}
                          disabled={loading}
                        />
                        <Icon3D name={serviceStyle(service.code).icon3d} size={20} float={false} />
                        {service.name}
                      </label>
                    ))
                  : !listsError &&
                    Array.from({ length: 5 }, (_, i) => <Skeleton key={i} width={120} height={36} radius={999} />)}
              </div>
              {fieldError('services') && <div className="invalid-feedback d-block">{fieldError('services')}</div>}
            </div>

            <div className="row g-3">
              <div className="col-sm-6">
                <label htmlFor="vehicleType" className="form-label">
                  You ride / drive
                </label>
                <select
                  id="vehicleType"
                  name="vehicleType"
                  className="form-select"
                  value={form.vehicleType}
                  onChange={handleChange}
                  disabled={loading}
                >
                  {PROVIDER_VEHICLE_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-sm-6">
                {textField('cnicNumber', 'CNIC number', {
                  inputMode: 'numeric',
                  placeholder: '61101-1234567-1',
                  maxLength: 15,
                  onChange: (event) => update('cnicNumber', formatCnic(event.target.value)),
                })}
              </div>
            </div>

            <div>
              <label htmlFor="partnerId" className="form-label">
                {form.services.includes('FUEL')
                  ? 'Petrol pump you work for'
                  : 'Pump or workshop you work for (optional)'}
              </label>
              <select
                id="partnerId"
                name="partnerId"
                className={`form-select ${fieldError('partnerId') ? 'is-invalid' : ''}`}
                value={form.partnerId}
                onChange={handleChange}
                onBlur={handleBlur}
                aria-invalid={Boolean(fieldError('partnerId')) || undefined}
                disabled={loading || !partners}
              >
                <option value="">{partners ? 'Independent (no partner)' : 'Loading…'}</option>
                {partnerOptions.map((partner) => (
                  <option key={partner.id} value={partner.id}>
                    {partner.businessName} · {partner.area}
                  </option>
                ))}
              </select>
              {fieldError('partnerId') ? (
                <div className="invalid-feedback d-block">{fieldError('partnerId')}</div>
              ) : (
                <div className="form-text">Only businesses approved by Hamraah are listed.</div>
              )}
            </div>
          </section>
        )}

        {/* ---------- 3b. Partner details ---------- */}
        {role === 'PARTNER' && (
          <section className={styles.group} aria-labelledby="business-title">
            <h2 id="business-title" className={styles.groupTitle}>
              <i className="bi bi-shop" aria-hidden="true" /> Your business
            </h2>

            <div className={styles.chips} role="radiogroup" aria-label="Business type">
              {PARTNER_TYPES.map((type) => (
                <label key={type.value} className={styles.chip}>
                  <input
                    type="radio"
                    name="type"
                    value={type.value}
                    checked={form.type === type.value}
                    onChange={handleChange}
                    disabled={loading}
                  />
                  <i className={`bi ${type.icon}`} aria-hidden="true" />
                  {type.label}
                </label>
              ))}
            </div>

            {textField('businessName', 'Business name', { placeholder: 'Go Petroleum I-10 Markaz', maxLength: 120 })}
            <div className="row g-3">
              <div className="col-sm-5">
                {textField('area', 'Sector / area', { placeholder: 'I-10', maxLength: 80 })}
              </div>
              <div className="col-sm-7">
                {textField(
                  'businessPhone',
                  'Business phone (optional)',
                  { type: 'tel', placeholder: '051-4440909' },
                  'Leave empty to use your mobile number',
                )}
              </div>
            </div>
            {textField('address', 'Full address', { placeholder: 'I-10 Markaz, Islamabad', maxLength: 255 })}

            <div>
              <div className={styles.mapTools}>
                <span className="form-label mb-0">Location on the map</span>
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={locateBusiness}
                  disabled={geo.loading || loading}
                >
                  {geo.loading ? (
                    <span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />
                  ) : (
                    <i className="bi bi-crosshair me-1" aria-hidden="true" />
                  )}
                  Use my location
                </button>
              </div>
              <Suspense fallback={<Skeleton className={styles.mapPlaceholder} />}>
                <LocationPicker
                  value={form.lat !== null ? { lat: form.lat, lng: form.lng } : null}
                  onChange={pickLocation}
                />
              </Suspense>
              <div className={`mt-2 ${styles.coords}`}>
                {form.lat !== null ? (
                  <>
                    <i className="bi bi-geo-alt-fill text-primary me-1" aria-hidden="true" />
                    {form.lat.toFixed(5)}, {form.lng.toFixed(5)}
                  </>
                ) : (
                  'Click the map where your pump or workshop is.'
                )}
              </div>
              {geo.error && <div className="form-text text-danger">{geo.error}</div>}
              {(((submitted || touched.location) && errors.location) || serverErrors.lat || serverErrors.lng) && (
                <div className="invalid-feedback d-block">
                  {errors.location || serverErrors.lat || serverErrors.lng}
                </div>
              )}
            </div>
          </section>
        )}

        <LoadingButton
          type="submit"
          className={`btn-lg ${styles.submit}`}
          loading={loading}
          loadingText="Creating your account…"
        >
          {role === 'CUSTOMER' ? 'Create account' : 'Submit application'}{' '}
          <i className="bi bi-arrow-right" aria-hidden="true" />
        </LoadingButton>

        {role !== 'CUSTOMER' && (
          <p className="form-text text-center m-0">
            <i className="bi bi-info-circle me-1" aria-hidden="true" />
            {role === 'PROVIDER' ? 'Providers' : 'Partners'} can log in at once; jobs start after an admin approves your
            documents.
          </p>
        )}
      </form>

      <p className={styles.switch}>
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthLayout>
  )
}
