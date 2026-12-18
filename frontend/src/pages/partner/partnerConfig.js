// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 11: rules of the partner forms (onboarding + business profile). They
// MIRROR the backend (RegisterPartnerDto and partners/partner-services.ts),
// so a mistake is shown at once; the server still checks everything.
import { MAX_DOCUMENT_MB } from '../../config/providerDocuments'
import { PARTNER_TYPES, PK_PHONE_REGEX, isInServiceArea, normalisePhone } from '../../utils/validators'

// Which services each kind of business may offer. A pump sells fuel (its
// riders deliver it), a workshop repairs and never sells fuel.
export const SERVICES_BY_TYPE = {
  PETROL_PUMP: ['FUEL', 'TYRE', 'BATTERY'],
  WORKSHOP: ['MECHANIC', 'TYRE', 'BATTERY', 'TOWING'],
}

// A pump must always offer FUEL (backend: checkPartnerServices)
export const REQUIRED_SERVICE = { PETROL_PUMP: 'FUEL' }

// Label, icon and the reason the type is locked after registration
export const typeInfo = (type) => {
  const base = PARTNER_TYPES.find((option) => option.value === type) ?? { label: type, icon: 'bi-shop' }
  return {
    ...base,
    locked:
      type === 'PETROL_PUMP'
        ? 'A petrol pump cannot turn into a workshop: its fuel riders depend on it to collect fuel.'
        : 'The business type was chosen at registration and cannot be changed here.',
  }
}

// The one business document (trade licence, OGRA licence or registration).
// Same rules as the backend's upload pipe: JPG/PNG/WEBP/PDF, at most 3 MB.
export const BUSINESS_DOCUMENT = {
  label: 'Business document',
  hint: 'Trade licence, OGRA licence (pumps) or business registration certificate.',
  icon: 'bi-file-earmark-text',
  accept: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  typesLabel: 'JPG, PNG, WEBP or PDF',
  maxMb: MAX_DOCUMENT_MB,
}

// The form's values from GET /partners/me
export const businessForm = (business) => ({
  businessName: business?.businessName ?? '',
  area: business?.area ?? '',
  address: business?.address ?? '',
  businessPhone: business?.phone ?? '',
  lat: business?.lat ?? null,
  lng: business?.lng ?? null,
  services: (business?.services ?? []).map((service) => service.code),
})

// ---------- Checks (the field names are the PATCH /partners/me names) ----------

export function validateDetails(form) {
  const errors = {}
  const businessName = form.businessName.trim()
  if (businessName.length < 3 || businessName.length > 120) {
    errors.businessName = 'Business name must be 3 to 120 characters.'
  }
  const area = form.area.trim()
  if (area.length < 2 || area.length > 80) errors.area = 'Enter the sector or area, like I-10 or Saddar.'
  const address = form.address.trim()
  if (address.length < 5 || address.length > 255) errors.address = 'Enter the full address (at least 5 characters).'
  // Required here (the business always has a number: customers call it)
  if (!form.businessPhone.trim()) errors.businessPhone = 'Enter the business phone number.'
  else if (!PK_PHONE_REGEX.test(normalisePhone(form.businessPhone))) {
    errors.businessPhone = 'Enter a number like 051-2870101 or 0300-1234567.'
  }
  return errors
}

export function validateLocation(form) {
  if (form.lat === null || form.lng === null) return { location: 'Pick your business on the map.' }
  if (!isInServiceArea(form.lat, form.lng)) return { location: 'The location must be inside Islamabad or Rawalpindi.' }
  return {}
}

export function validateServices(type, services) {
  if (services.length === 0) return { services: 'Tick at least one service.' }
  const required = REQUIRED_SERVICE[type]
  if (required && !services.includes(required)) return { services: 'A petrol pump must offer fuel delivery.' }
  return {}
}

// ---------- PATCH bodies ----------

// The PATCH body of each part, cleaned the way the backend stores it
export const detailsBody = (form) => ({
  businessName: form.businessName.trim(),
  area: form.area.trim(),
  address: form.address.trim(),
  businessPhone: normalisePhone(form.businessPhone), // "051-287 0101" -> "0512870101"
})
export const locationBody = (form) => ({ lat: form.lat, lng: form.lng })
export const servicesBody = (form) => ({ services: form.services })

// Only the fields that really changed: nothing is sent when nothing changed
// (and the server never gets an untouched field back by mistake)
export function onlyChanged(body, business) {
  const saved = businessForm(business)
  const same = (key, value) =>
    key === 'services'
      ? [...value].sort().join() === [...saved.services].sort().join()
      : String(value) === String(saved[key] ?? '')
  return Object.fromEntries(Object.entries(body).filter(([key, value]) => !same(key, value)))
}
