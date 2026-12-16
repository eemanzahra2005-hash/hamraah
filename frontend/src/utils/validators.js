// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Client-side validation that MIRRORS the backend DTO rules
// (backend/src/common/validation.ts and backend/src/auth/dto/*.ts).
// The server still checks everything (never trust the browser); checking
// here too just gives instant feedback without a round trip.

// ---------- Same regular expressions as the backend ----------
export const PK_MOBILE_REGEX = /^03\d{9}$/ // 03001234567
export const PK_PHONE_REGEX = /^0\d{9,10}$/ // 051-2870101 or 03001234567 (after removing dashes)
export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).+$/ // a letter AND a number
export const CNIC_REGEX = /^\d{5}-\d{7}-\d$/ // 12345-1234567-1
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 72 // bcrypt only reads 72 bytes
export const SUPPORTED_CITIES = ['Islamabad', 'Rawalpindi']
export const PROVIDER_VEHICLE_TYPES = [
  { value: 'BIKE', label: 'Motorbike' },
  { value: 'CAR', label: 'Car' },
  { value: 'PICKUP', label: 'Pickup' },
  { value: 'TOW_TRUCK', label: 'Tow truck' },
]
export const PARTNER_TYPES = [
  { value: 'PETROL_PUMP', label: 'Petrol pump', icon: 'bi-fuel-pump' },
  { value: 'WORKSHOP', label: 'Workshop', icon: 'bi-tools' },
]

// The Islamabad/Rawalpindi box (backend/src/geo/service-area.ts)
export const SERVICE_AREA = { minLat: 33.4, maxLat: 33.85, minLng: 72.8, maxLng: 73.4 }
export const isInServiceArea = (lat, lng) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= SERVICE_AREA.minLat &&
  lat <= SERVICE_AREA.maxLat &&
  lng >= SERVICE_AREA.minLng &&
  lng <= SERVICE_AREA.maxLng

// ---------- Same clean-up as the backend's @Transform helpers ----------
export const normalisePhone = (value) => value.replace(/[\s-]/g, '') // "0300-123 4567" -> "03001234567"

// Typing help: "6110112345671" -> "61101-1234567-1" while the user types
export function formatCnic(value) {
  const digits = value.replace(/\D/g, '').slice(0, 13)
  if (digits.length <= 5) return digits
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`
}

// ---------- Password checklist (shown live under the field) ----------
export const passwordChecks = (password) => [
  { label: 'At least 8 characters', ok: password.length >= PASSWORD_MIN && password.length <= PASSWORD_MAX },
  { label: 'At least one letter', ok: /[A-Za-z]/.test(password) },
  { label: 'At least one number', ok: /\d/.test(password) },
]

// ---------- Form validators: return { field: 'message' } (empty = valid) ----------

// LoginDto: valid email, password not empty
export function validateLogin({ email, password }) {
  const errors = {}
  if (!email.trim()) errors.email = 'Enter your email address.'
  else if (!EMAIL_REGEX.test(email.trim())) errors.email = 'Enter a valid email address, like ayesha@example.com.'
  if (!password) errors.password = 'Enter your password.'
  else if (password.length > PASSWORD_MAX) errors.password = `Password must be at most ${PASSWORD_MAX} characters.`
  return errors
}

// RegisterDto (+ RegisterProviderDto / RegisterPartnerDto by role)
export function validateRegister(form, role) {
  const errors = {}
  const name = form.name.trim()

  // name: 2-100 characters
  if (name.length < 2) errors.name = 'Enter your full name (at least 2 letters).'
  else if (name.length > 100) errors.name = 'Name must be at most 100 characters.'

  // email: valid, at most 150
  if (!EMAIL_REGEX.test(form.email.trim())) errors.email = 'Enter a valid email address.'
  else if (form.email.trim().length > 150) errors.email = 'Email must be at most 150 characters.'

  // phone: Pakistani mobile 03XXXXXXXXX (dashes and spaces allowed while typing)
  if (!PK_MOBILE_REGEX.test(normalisePhone(form.phone))) {
    errors.phone = 'Enter a Pakistani mobile number like 0300-1234567.'
  }

  // password: 8-72, a letter and a number; confirmation must match
  if (!passwordChecks(form.password).every((check) => check.ok) || !PASSWORD_REGEX.test(form.password)) {
    errors.password = 'Use 8 or more characters with at least one letter and one number.'
  }
  if (form.confirmPassword !== form.password) errors.confirmPassword = 'The passwords do not match.'

  // city: Islamabad or Rawalpindi only
  if (!SUPPORTED_CITIES.includes(form.city)) errors.city = 'Hamraah works in Islamabad and Rawalpindi.'

  if (role === 'PROVIDER') Object.assign(errors, validateProvider(form))
  if (role === 'PARTNER') Object.assign(errors, validatePartner(form))
  return errors
}

// RegisterProviderDto
function validateProvider(form) {
  const errors = {}
  if (form.services.length === 0) errors.services = 'Choose at least one service you offer.'
  if (!PROVIDER_VEHICLE_TYPES.some((t) => t.value === form.vehicleType)) {
    errors.vehicleType = 'Choose what you ride or drive.'
  }
  if (!CNIC_REGEX.test(form.cnicNumber)) errors.cnicNumber = 'Enter your CNIC like 61101-1234567-1.'
  // Business rule (backend provider-rules.ts): a fuel rider must belong to a petrol pump
  if (form.services.includes('FUEL') && !form.partnerId) {
    errors.partnerId = 'Fuel riders must choose the approved petrol pump they work for.'
  }
  return errors
}

// RegisterPartnerDto
function validatePartner(form) {
  const errors = {}
  const businessName = form.businessName.trim()
  if (businessName.length < 3 || businessName.length > 120) {
    errors.businessName = 'Business name must be 3 to 120 characters.'
  }
  if (!PARTNER_TYPES.some((t) => t.value === form.type)) errors.type = 'Choose petrol pump or workshop.'
  const area = form.area.trim()
  if (area.length < 2 || area.length > 80) errors.area = 'Enter the sector or area, like I-10 or Saddar.'
  const address = form.address.trim()
  if (address.length < 5 || address.length > 255) errors.address = 'Enter the full address (at least 5 characters).'
  if (form.businessPhone && !PK_PHONE_REGEX.test(normalisePhone(form.businessPhone))) {
    errors.businessPhone = 'Enter a number like 051-2870101 or 0300-1234567.'
  }
  if (form.lat === null || form.lng === null) {
    errors.location = 'Pick your business location on the map or use your current location.'
  } else if (!isInServiceArea(form.lat, form.lng)) {
    errors.location = 'The location must be inside Islamabad or Rawalpindi.'
  }
  return errors
}
