// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  ADDRESS_LENGTH,
  BATTERY_SERVICES,
  FUEL_LITRES,
  MECHANIC_NOTES,
  MECHANIC_PROBLEMS,
  TYRE_POSITIONS,
  TYRE_PROBLEMS,
} from '../../../config/booking'
import { isInServiceArea } from '../../../utils/validators'

// ============================================================================
// The booking wizard's state, managed with useReducer.
// Why a reducer and not 10 useState calls? The steps depend on each other:
// changing the vehicle or the service must also reset the details and throw
// away an old quote. A reducer keeps every such rule in ONE pure function
// (state + action -> new state), which is easy to read and to test.
// ============================================================================

export const STEPS = [
  // icon = 3D icon of the step (ProgressSteps)
  { key: 'vehicle', label: 'Vehicle', icon: 'car' },
  { key: 'service', label: 'Service', icon: 'tools' },
  { key: 'details', label: 'Details', icon: 'notepad' },
  { key: 'location', label: 'Location', icon: 'pin' },
  { key: 'providers', label: 'Providers', icon: 'users' },
  { key: 'payment', label: 'Payment', icon: 'card' },
  { key: 'confirm', label: 'Confirm', icon: 'check' },
]
export const STEP = Object.fromEntries(STEPS.map((step, index) => [step.key, index]))

// Starting values of the details form, per service
export function defaultDetails(serviceCode) {
  switch (serviceCode) {
    case 'FUEL':
      return { litres: '3' }
    case 'TYRE':
      return { tyrePosition: '', tubeType: 'TUBELESS', problem: 'PUNCTURE' }
    case 'MECHANIC':
      return { problem: '', notes: '' }
    case 'BATTERY':
      return { batteryService: 'JUMP_START' }
    case 'TOWING':
      return { dropOffAddress: '', dropOff: null }
    default:
      return {}
  }
}

// Day 12: details passed in the URL by "Book this service" on the warning-
// lights page, e.g. ?service=MECHANIC&problem=OVERHEATING&notes=Dashboard...
// A URL can be typed by anyone, so nothing is trusted: only values the form
// itself offers are kept, everything else stays at its default.
export function detailsFromUrl(serviceCode, params) {
  const details = {}
  const problem = params.get('problem')
  if (serviceCode === 'MECHANIC') {
    if (MECHANIC_PROBLEMS.some((option) => option.value === problem)) details.problem = problem
    const notes = params.get('notes')?.trim()
    if (notes && notes.length >= MECHANIC_NOTES.min) details.notes = notes.slice(0, MECHANIC_NOTES.max)
  }
  if (serviceCode === 'TYRE' && TYRE_PROBLEMS.some((option) => option.value === problem)) {
    details.problem = problem
  }
  const battery = params.get('batteryService')
  if (serviceCode === 'BATTERY' && BATTERY_SERVICES.some((option) => option.value === battery)) {
    details.batteryService = battery
  }
  return details
}

export const initialBooking = {
  step: STEP.vehicle,
  vehicleId: '',
  serviceCode: '',
  details: {},
  location: null, // { lat, lng }
  address: '',
  quote: null, // the answer of POST /requests/quote
  providerId: '', // '' = let Hamraah offer it to the best provider
  paymentMethod: 'CASH',
  voice: null, // { transcript, intent, applied: ['service', ...] }
  errors: {},
}

const clearQuote = { quote: null, providerId: '' }

export function bookingReducer(state, action) {
  switch (action.type) {
    case 'PRESELECT':
      // From the URL (?vehicle=...&service=FUEL) or the only vehicle.
      // Day 12: action.details = checked details from the URL (detailsFromUrl)
      return {
        ...state,
        vehicleId: action.vehicleId ?? state.vehicleId,
        serviceCode: action.serviceCode ?? state.serviceCode,
        details: action.serviceCode ? { ...defaultDetails(action.serviceCode), ...action.details } : state.details,
        step: action.step ?? state.step,
      }

    case 'SET_VEHICLE':
      // A bike has no FRONT_LEFT tyre: the details start again
      return {
        ...state,
        ...clearQuote,
        vehicleId: action.vehicleId,
        details: defaultDetails(state.serviceCode),
        errors: {},
      }

    case 'SET_SERVICE':
      return {
        ...state,
        ...clearQuote,
        serviceCode: action.serviceCode,
        details: defaultDetails(action.serviceCode),
        voice: null,
        errors: {},
      }

    case 'SET_DETAIL':
      return {
        ...state,
        ...clearQuote,
        details: { ...state.details, [action.field]: action.value },
        errors: { ...state.errors, [action.field]: undefined },
      }

    case 'SET_LOCATION':
      return { ...state, ...clearQuote, location: action.location, errors: { ...state.errors, location: undefined } }

    case 'SET_ADDRESS':
      return { ...state, address: action.address, errors: { ...state.errors, address: undefined } }

    case 'SET_QUOTE':
      return { ...state, quote: action.quote }

    case 'SET_PROVIDER':
      return { ...state, providerId: action.providerId }

    case 'SET_PAYMENT':
      return { ...state, paymentMethod: action.method }

    case 'SET_ERRORS':
      return { ...state, errors: action.errors }

    case 'GO_TO':
      return { ...state, step: action.step, errors: {} }

    case 'APPLY_VOICE':
      return applyVoice(state, action)

    default:
      return state
  }
}

// ----------------------------------------------------------------------------
// Voice booking: the backend's /ai/voice-intent answer pre-fills the form.
// Every value is checked against OUR lists again before it is used (the AI
// answer is never trusted blindly), and the customer reviews it on the
// Details step before going on.
// ----------------------------------------------------------------------------
function applyVoice(state, { intent, transcript, vehicles }) {
  const applied = []
  let next = { ...state, ...clearQuote, errors: {} }

  // 1. Vehicle: "gaari" = car, "bike" = bike. Only switch if the customer's
  //    chosen vehicle is of the other type and they own one of that type.
  let vehicle = vehicles.find((v) => v.id === next.vehicleId)
  if (intent.vehicleType && vehicle?.spec.type !== intent.vehicleType) {
    const match = vehicles.find((v) => v.spec.type === intent.vehicleType)
    if (match) {
      next.vehicleId = match.id
      vehicle = match
      applied.push('vehicle')
    }
  }
  if (!vehicle && vehicles.length > 0) {
    vehicle = vehicles[0]
    next.vehicleId = vehicle.id
  }

  // 2. Service and its details
  if (intent.serviceCode) {
    next.serviceCode = intent.serviceCode
    next.details = defaultDetails(intent.serviceCode)
    applied.push('service')

    if (intent.serviceCode === 'FUEL' && intent.litres) {
      const tank = Number(vehicle?.spec.tankCapacity ?? FUEL_LITRES.max)
      const litres = Math.min(Math.max(intent.litres, FUEL_LITRES.min), FUEL_LITRES.max, tank)
      next.details.litres = String(litres)
      applied.push('litres')
    }
    if (intent.serviceCode === 'TYRE') {
      const positions = TYRE_POSITIONS[vehicle?.spec.type ?? 'CAR'].map((p) => p.value)
      if (positions.includes(intent.tyrePosition)) {
        next.details.tyrePosition = intent.tyrePosition
        applied.push('tyre')
      }
      if (TYRE_PROBLEMS.some((p) => p.value === intent.problem)) {
        next.details.problem = intent.problem
        applied.push('problem')
      }
    }
    if (intent.serviceCode === 'MECHANIC') {
      if (MECHANIC_PROBLEMS.some((p) => p.value === intent.problem)) {
        next.details.problem = intent.problem
        applied.push('problem')
      }
      // The customer's own words describe the problem best
      if (transcript.trim().length >= MECHANIC_NOTES.min) {
        next.details.notes = transcript.trim().slice(0, MECHANIC_NOTES.max)
        applied.push('notes')
      }
    }
  }

  // 3. "F-7 Markaz ke paas" -> the address box (the pin is still set on the map)
  if (intent.placeText && !next.address.trim()) {
    next.address = intent.placeText
    applied.push('place')
  }

  next.voice = { transcript, intent, applied }
  // Go to Details to review (only if we know the service)
  next.step = intent.serviceCode ? STEP.details : next.step
  return next
}

// ----------------------------------------------------------------------------
// The "details" object exactly as the backend's DTO for this service wants it
// (FuelDetailsDto, TyreDetailsDto, ...). Unknown fields would be refused.
// ----------------------------------------------------------------------------
export function buildDetails(serviceCode, details, vehicle) {
  switch (serviceCode) {
    case 'FUEL':
      // fuelType must be the vehicle's own fuel: the backend checks it too
      return { litres: Number(details.litres), fuelType: vehicle?.spec.fuelType }
    case 'TYRE':
      return { tyrePosition: details.tyrePosition, tubeType: details.tubeType, problem: details.problem }
    case 'MECHANIC':
      return { problem: details.problem, notes: details.notes.trim() }
    case 'BATTERY':
      return { batteryService: details.batteryService }
    case 'TOWING':
      return {
        dropOffAddress: details.dropOffAddress.trim(),
        dropOffLat: details.dropOff?.lat,
        dropOffLng: details.dropOff?.lng,
      }
    default:
      return {}
  }
}

// The body of POST /requests/quote (and of POST /requests, plus address)
export function buildQuoteBody(state, vehicle) {
  return {
    vehicleId: state.vehicleId,
    serviceCode: state.serviceCode,
    details: buildDetails(state.serviceCode, state.details, vehicle),
    lat: Number(state.location.lat.toFixed(6)),
    lng: Number(state.location.lng.toFixed(6)),
  }
}

// ----------------------------------------------------------------------------
// Validation of one step (same limits as the backend DTOs).
// Returns { field: message }; empty = the step is complete.
// ----------------------------------------------------------------------------
export function validateStep(step, state, vehicle) {
  const errors = {}
  const { details } = state

  if (step === STEP.vehicle && !vehicle) errors.vehicleId = 'Choose the vehicle that needs help.'

  if (step === STEP.service && !state.serviceCode) errors.serviceCode = 'Choose the help you need.'

  if (step === STEP.details) {
    switch (state.serviceCode) {
      case 'FUEL': {
        const litres = Number(details.litres)
        const tank = Number(vehicle?.spec.tankCapacity ?? FUEL_LITRES.max)
        const max = Math.min(FUEL_LITRES.max, tank)
        if (!Number.isFinite(litres) || litres < FUEL_LITRES.min || litres > max) {
          errors.litres = `Choose ${FUEL_LITRES.min} to ${max} litres.`
        } else if (!/^\d+(\.\d{1,2})?$/.test(String(details.litres))) {
          errors.litres = 'Use at most 2 decimals, like 2.5.'
        }
        break
      }
      case 'TYRE': {
        const positions = TYRE_POSITIONS[vehicle?.spec.type ?? 'CAR'].map((p) => p.value)
        if (!positions.includes(details.tyrePosition)) errors.tyrePosition = 'Which tyre has the problem?'
        if (!details.problem) errors.problem = 'What happened to the tyre?'
        break
      }
      case 'MECHANIC': {
        if (!details.problem) errors.problem = 'Choose the kind of problem.'
        const notes = details.notes.trim()
        if (notes.length < MECHANIC_NOTES.min || notes.length > MECHANIC_NOTES.max) {
          errors.notes = `Describe the problem in ${MECHANIC_NOTES.min} to ${MECHANIC_NOTES.max} characters.`
        }
        break
      }
      case 'BATTERY':
        if (!details.batteryService) errors.batteryService = 'Choose jump-start or a new battery.'
        break
      case 'TOWING': {
        const drop = details.dropOffAddress.trim()
        if (drop.length < ADDRESS_LENGTH.min || drop.length > ADDRESS_LENGTH.max) {
          errors.dropOffAddress = 'Where should we take the vehicle? (at least 5 characters)'
        }
        if (!details.dropOff) errors.dropOff = 'Pick the drop-off point on the map, or choose a workshop.'
        else if (!isInServiceArea(details.dropOff.lat, details.dropOff.lng)) {
          errors.dropOff = 'The drop-off must be inside Islamabad or Rawalpindi.'
        }
        break
      }
      default:
        errors.serviceCode = 'Choose the help you need first.'
    }
  }

  if (step === STEP.location) {
    if (!state.location) errors.location = 'Show us where you are: use your location or tap the map.'
    else if (!isInServiceArea(state.location.lat, state.location.lng)) {
      errors.location = 'Hamraah works inside Islamabad and Rawalpindi. Move the pin inside the dashed box.'
    }
    const address = state.address.trim()
    if (address.length < ADDRESS_LENGTH.min || address.length > ADDRESS_LENGTH.max) {
      errors.address = 'Add a landmark or street so the provider finds you (at least 5 characters).'
    }
  }

  if (step === STEP.providers) {
    if (!state.quote) errors.quote = 'Wait for the prices to load.'
    else if (state.quote.providers.length === 0)
      errors.quote = 'No provider is free nearby right now. Try again in a few minutes.'
  }

  return errors
}
