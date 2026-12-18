// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../../api/errors'
import { walletApi } from '../../../api/paymentsApi'
import { serviceTypesApi } from '../../../api/serviceTypesApi'
import { EmptyState } from '../../../components/EmptyState/EmptyState'
import { LoadingButton } from '../../../components/LoadingButton/LoadingButton'
import { PageHeader } from '../../../components/PageHeader/PageHeader'
import { ProgressSteps } from '../../../components/ProgressSteps/ProgressSteps'
import { Skeleton } from '../../../components/Skeleton/Skeleton'
import { StatusBadge } from '../../../components/StatusBadge/StatusBadge'
import { describeDetails, paymentMethodLabel } from '../../../config/booking'
import { SERVICE_STYLE } from '../../../config/services'
import { createBooking, fetchActiveBooking, selectActiveBooking } from '../../../features/bookings/bookingsSlice'
import { fetchMyVehicles, selectVehicles } from '../../../features/vehicles/vehiclesSlice'
import { useToast } from '../../../hooks/useToast'
import { formatPKR } from '../../../utils/format'
import { rememberPaymentMethod } from '../../../utils/paymentPreference'
import { VehicleFormModal } from '../VehicleFormModal'
import styles from './Booking.module.scss'
import {
  bookingReducer,
  buildDetails,
  buildQuoteBody,
  detailsFromUrl,
  initialBooking,
  STEP,
  STEPS,
  validateStep,
} from './bookingReducer'
import { ConfirmStep } from './steps/ConfirmStep'
import { DetailsStep } from './steps/DetailsStep'
import { LocationStep } from './steps/LocationStep'
import { PaymentStep } from './steps/PaymentStep'
import { ProvidersStep } from './steps/ProvidersStep'
import { ServiceStep } from './steps/ServiceStep'
import { VehicleStep } from './steps/VehicleStep'

const STEP_TEXT = [
  { title: 'Which vehicle needs help?', hint: 'Pick the car or bike from your account.' },
  { title: 'What help do you need?', hint: 'Every price is the base fee plus the distance to you.' },
  { title: 'Tell us a little more', hint: 'Fill in the form, or just say what happened.' },
  { title: 'Where are you?', hint: 'Use your location or tap the map, then add a landmark.' },
  { title: 'Who can come, and the price', hint: 'Live road distance, arrival time and the full price.' },
  { title: 'How will you pay?', hint: 'Choose now; you pay when it is due.' },
  { title: 'Check and book', hint: 'Everything in one place before we send it out.' },
]

// /customer/book: the 7-step booking wizard.
// - The wizard's own data: useReducer (bookingReducer.js)
// - App-wide data: Redux (vehicles, the new booking, the active request)
// - Last step: createBooking (POST /api/requests), then the request page
export default function BookingWizard() {
  const reduxDispatch = useDispatch()
  const navigate = useNavigate()
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const vehiclesState = useSelector(selectVehicles)
  const active = useSelector(selectActiveBooking)

  const [state, dispatch] = useReducer(bookingReducer, initialBooking)
  const [services, setServices] = useState({ status: 'loading', items: [], error: null })
  const [wallet, setWallet] = useState(null)
  const [addingVehicle, setAddingVehicle] = useState(false)
  const [booking, setBooking] = useState(false)
  const [bookError, setBookError] = useState(null)
  const [checkingActive, setCheckingActive] = useState(true)
  const preselected = useRef(false)
  const headingRef = useRef(null)
  const firstRender = useRef(true)

  const vehicle = vehiclesState.items.find((item) => item.id === state.vehicleId)
  const service = services.items.find((item) => item.code === state.serviceCode)
  const provider = state.quote?.providers.find((item) => item.providerId === state.providerId)
  const voiceFirst = searchParams.get('voice') === '1'
  // Day 12: opened by "Book this service" on the warning-lights page
  const fromWarningLights = searchParams.get('from') === 'warning-lights'

  // ---------- Data the wizard needs ----------
  useEffect(() => {
    reduxDispatch(fetchMyVehicles())
    // One active request at a time: check before showing the wizard
    reduxDispatch(fetchActiveBooking()).finally(() => setCheckingActive(false))
  }, [reduxDispatch])

  // servicesAttempt grows on "Try again": a new number re-runs the effect.
  // State is only set when the answer arrives (not synchronously in the
  // effect), and "loading" is set by the click itself.
  const [servicesAttempt, setServicesAttempt] = useState(0)
  useEffect(() => {
    let ignore = false
    serviceTypesApi
      .list()
      .then((items) => {
        if (!ignore)
          setServices({ status: 'done', items: items.filter((item) => item.isActive !== false), error: null })
      })
      .catch((error) => !ignore && setServices({ status: 'failed', items: [], error: getErrorMessage(error) }))
    return () => {
      ignore = true
    }
  }, [servicesAttempt])

  const loadServices = useCallback(() => {
    setServices({ status: 'loading', items: [], error: null })
    setServicesAttempt((count) => count + 1)
  }, [])

  // The wallet balance, shown on the payment step (optional)
  useEffect(() => {
    walletApi
      .mine({ page: 1, limit: 1 })
      .then(setWallet)
      .catch(() => setWallet(null))
  }, [])

  // ?vehicle=<id>&service=FUEL (from the dashboard buttons): skip ahead once
  // the vehicles are loaded. With a single vehicle, it is chosen for you.
  useEffect(() => {
    if (preselected.current || vehiclesState.status !== 'succeeded') return
    preselected.current = true
    const items = vehiclesState.items
    const fromUrl = items.find((item) => item.id === searchParams.get('vehicle'))
    const vehicleId = fromUrl?.id ?? (items.length === 1 ? items[0].id : undefined)
    const code = searchParams.get('service')?.toUpperCase()
    const serviceCode = Object.keys(SERVICE_STYLE).includes(code) ? code : undefined
    const details = serviceCode ? detailsFromUrl(serviceCode, searchParams) : undefined
    const step = voiceFirst || !vehicleId ? STEP.vehicle : serviceCode ? STEP.details : STEP.service
    dispatch({ type: 'PRESELECT', vehicleId, serviceCode, details, step })
  }, [vehiclesState.status, vehiclesState.items, searchParams, voiceFirst])

  // A new step: scroll up and move the keyboard focus to its heading, so a
  // screen reader announces where the user is now
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
    headingRef.current?.focus({ preventScroll: true })
  }, [state.step])

  // ---------- Navigation ----------
  const goBack = () => dispatch({ type: 'GO_TO', step: Math.max(0, state.step - 1) })

  const goNext = () => {
    const errors = validateStep(state.step, state, vehicle)
    if (Object.keys(errors).length > 0) {
      dispatch({ type: 'SET_ERRORS', errors })
      return
    }
    if (state.step === STEP.confirm) book()
    else dispatch({ type: 'GO_TO', step: state.step + 1 })
  }

  // useCallback: the Modal re-runs its focus effect when onClose changes
  const closeVehicleForm = useCallback(() => setAddingVehicle(false), [])

  const applyVoice = (intent, transcript) =>
    dispatch({ type: 'APPLY_VOICE', intent, transcript, vehicles: vehiclesState.items })

  // ---------- Book: POST /api/requests through the Redux bookings slice ----------
  const book = async () => {
    // Every step is checked once more (e.g. after jumping back with Edit)
    for (let step = STEP.vehicle; step < STEP.confirm; step += 1) {
      const errors = validateStep(step, state, vehicle)
      if (Object.keys(errors).length > 0) {
        dispatch({ type: 'GO_TO', step })
        dispatch({ type: 'SET_ERRORS', errors })
        return
      }
    }
    const body = { ...buildQuoteBody(state, vehicle), address: state.address.trim() }
    if (state.providerId) body.preferredProviderId = state.providerId

    setBooking(true)
    setBookError(null)
    try {
      const request = await reduxDispatch(createBooking(body)).unwrap()
      rememberPaymentMethod(request.id, state.paymentMethod)
      toast.success('We are asking the provider now. Keep this page open for live updates.', 'Request booked')
      navigate(`/customer/requests/${request.id}`, { replace: true })
    } catch (error) {
      setBookError(error.message)
      // 409 = another request became active meanwhile: show it
      if (error.status === 409) reduxDispatch(fetchActiveBooking())
    } finally {
      setBooking(false)
    }
  }

  // ---------- One active request at a time ----------
  if (checkingActive && !active) {
    return (
      <div className="d-flex flex-column gap-3" aria-busy="true">
        <Skeleton height={40} width="40%" />
        <Skeleton height={320} radius={16} />
      </div>
    )
  }

  if (active) {
    return (
      <div className="d-flex flex-column gap-3">
        <PageHeader title="Book a service" back={{ to: '/customer', label: 'Overview' }} />
        <div className="card">
          <EmptyState
            icon="bi-hourglass-split"
            title="You already have a request in progress"
            message={`Hamraah handles one request at a time. Your ${active.service.name} request is ${active.status.replaceAll('_', ' ').toLowerCase()}.`}
            action={
              <div className="d-flex flex-column align-items-center gap-2">
                <StatusBadge status={active.status} />
                <Link to={`/customer/requests/${active.id}`} className="btn btn-primary">
                  Open my active request
                </Link>
              </div>
            }
          />
        </div>
      </div>
    )
  }

  const stepProps = { state, dispatch, vehicle }
  const isLast = state.step === STEP.confirm

  return (
    <div className="d-flex flex-column gap-3">
      <PageHeader
        title="Book a service"
        subtitle="Seven quick steps. Your request goes to the best provider near you."
        back={{ to: '/customer', label: 'Overview' }}
      />

      {fromWarningLights && state.serviceCode && (
        <div className="alert alert-info d-flex align-items-center gap-2 mb-0" role="status">
          <i className="bi bi-exclamation-octagon-fill" aria-hidden="true" />
          <span>
            Filled in from your warning-light scan. Check the details, then choose where you are.{' '}
            <Link to="/customer/warning-lights">Back to the scan</Link>
          </span>
        </div>
      )}

      <ProgressSteps steps={STEPS} current={state.step} onStepClick={(step) => dispatch({ type: 'GO_TO', step })} />

      <div className="row g-3 align-items-start">
        <div className="col-lg-8">
          <section className={`card ${styles.stepCard}`} aria-labelledby="step-title">
            <header>
              <h3 id="step-title" className={styles.stepTitle} ref={headingRef} tabIndex={-1}>
                {STEP_TEXT[state.step].title}
              </h3>
              <p className={styles.stepHint}>{STEP_TEXT[state.step].hint}</p>
            </header>

            {state.step === STEP.vehicle && (
              <VehicleStep
                {...stepProps}
                vehicles={vehiclesState.items}
                loading={vehiclesState.status === 'idle' || vehiclesState.status === 'loading'}
                onAddVehicle={() => setAddingVehicle(true)}
                onVoice={applyVoice}
                voiceFirst={voiceFirst}
              />
            )}
            {state.step === STEP.service && <ServiceStep {...stepProps} services={services} onRetry={loadServices} />}
            {state.step === STEP.details && <DetailsStep {...stepProps} services={services} onVoice={applyVoice} />}
            {state.step === STEP.location && <LocationStep {...stepProps} />}
            {state.step === STEP.providers && <ProvidersStep {...stepProps} />}
            {state.step === STEP.payment && (
              <PaymentStep {...stepProps} wallet={wallet} total={provider?.price.total} />
            )}
            {state.step === STEP.confirm && (
              <ConfirmStep {...stepProps} service={service} provider={provider} error={bookError} />
            )}

            {state.errors.quote && <div className="text-danger small">{state.errors.quote}</div>}

            <div className={styles.nav}>
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={goBack}
                disabled={state.step === 0 || booking}
              >
                <i className="bi bi-arrow-left me-1" aria-hidden="true" /> Back
              </button>
              <LoadingButton
                onClick={goNext}
                loading={booking}
                loadingText="Booking…"
                variant={isLast ? 'success' : 'primary'}
                disabled={vehiclesState.items.length === 0}
              >
                {isLast ? (
                  <>
                    <i className="bi bi-check2-circle" aria-hidden="true" /> Book now
                  </>
                ) : (
                  <>
                    Continue <i className="bi bi-arrow-right" aria-hidden="true" />
                  </>
                )}
              </LoadingButton>
            </div>
          </section>
        </div>

        <aside className="col-lg-4">
          <div className={`card ${styles.summary}`}>
            <div className="card-body">
              <h3 className="h6 mb-2">Your booking</h3>
              <ul className={styles.summaryList}>
                <SummaryRow
                  icon="bi-car-front"
                  label="Vehicle"
                  value={vehicle && `${vehicle.spec.make} ${vehicle.spec.model}`}
                />
                <SummaryRow icon="bi-tools" label="Service" value={service?.name} />
                <SummaryRow
                  icon="bi-card-checklist"
                  label="Details"
                  value={
                    state.step > STEP.details
                      ? describeDetails(state.serviceCode, buildDetails(state.serviceCode, state.details, vehicle))
                      : null
                  }
                />
                <SummaryRow icon="bi-geo-alt" label="Location" value={state.address.trim() || null} />
                <SummaryRow icon="bi-person-badge" label="Provider" value={provider?.name} />
                <SummaryRow
                  icon="bi-wallet2"
                  label="Price"
                  value={
                    provider ? `${formatPKR(provider.price.total)} · ${paymentMethodLabel(state.paymentMethod)}` : null
                  }
                />
              </ul>
            </div>
          </div>
        </aside>
      </div>

      <VehicleFormModal
        show={addingVehicle}
        vehicle={null}
        onClose={closeVehicleForm}
        onSaved={(saved) => dispatch({ type: 'SET_VEHICLE', vehicleId: saved.id })}
      />
    </div>
  )
}

function SummaryRow({ icon, label, value }) {
  return (
    <li className={value ? '' : styles.empty}>
      <i className={`bi ${icon}`} aria-hidden="true" />
      <div className="min-w-0">
        <span>{label}</span>
        <strong dir="auto">{value || 'Not chosen yet'}</strong>
      </div>
    </li>
  )
}
