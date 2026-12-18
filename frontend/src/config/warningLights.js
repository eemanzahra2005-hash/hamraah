// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 12: how the warning-light results look. The TEXTS (meaning, what to
// do) come from the backend; only colours, icons and labels live here.
// Colours follow the palette: danger red, warning yellow #CA8A04, info sky
// blue. Never orange.

export const SEVERITY = {
  STOP_NOW: {
    label: 'Stop now',
    tone: 'danger',
    icon: 'bi-sign-stop-fill',
    headline: 'Stop safely as soon as you can',
    hint: 'Driving on can damage the car or be unsafe.',
    colour: '#DC2626',
  },
  SERVICE_SOON: {
    label: 'Service soon',
    tone: 'warning',
    icon: 'bi-exclamation-triangle-fill',
    headline: 'Drive carefully and get it checked soon',
    hint: 'Not an emergency yet, but do not ignore it.',
    colour: '#CA8A04',
  },
  INFO: {
    label: 'Info',
    tone: 'info',
    icon: 'bi-info-circle-fill',
    headline: 'Nothing urgent',
    hint: 'A reminder, not a fault.',
    colour: '#0EA5E9',
  },
}

export const severityOf = (value) => SEVERITY[value] ?? SEVERITY.SERVICE_SOON

// One Bootstrap icon per light key of backend/data/warning-lights.json
export const LIGHT_ICON = {
  CHECK_ENGINE: 'bi-gear-wide-connected',
  BATTERY: 'bi-battery-half',
  OIL_PRESSURE: 'bi-droplet-half',
  COOLANT_TEMPERATURE: 'bi-thermometer-high',
  BRAKE: 'bi-exclamation-circle-fill',
  ABS: 'bi-disc-fill',
  AIRBAG: 'bi-person-standing',
  TYRE_PRESSURE: 'bi-life-preserver',
  LOW_FUEL: 'bi-fuel-pump-fill',
  POWER_STEERING: 'bi-sign-turn-slight-right-fill',
  TRACTION_CONTROL: 'bi-car-front-fill',
  SEATBELT: 'bi-person-check-fill',
  DOOR_OPEN: 'bi-door-open-fill',
  // Day 12B: the trained model's "Master warning light" (triangle with "!")
  MASTER_WARNING: 'bi-exclamation-triangle-fill',
}
export const lightIcon = (key) => LIGHT_ICON[key] ?? 'bi-exclamation-octagon-fill'

// What the detector status means for the page
export const DETECTOR_STATE = {
  READY: { canScan: true },
  MODEL_NOT_TRAINED: {
    canScan: false,
    icon: 'bi-hourglass-split',
    tone: 'info',
    title: 'The detector is still being trained',
    text: 'Photo scanning switches on as soon as the trained model is installed. Until then, find your light in the guide below: it explains every common light and lets you book help.',
  },
  UNAVAILABLE: {
    canScan: false,
    icon: 'bi-plug-fill',
    tone: 'neutral',
    title: 'The detector is offline right now',
    text: 'Please try again in a few minutes. Meanwhile, the guide below explains every common warning light.',
  },
}

// Day 12: "Book this service" -> the booking wizard with the service and
// its details already chosen, e.g.
// /customer/book?service=MECHANIC&problem=OVERHEATING&notes=Dashboard...
// The wizard checks every value again before using it (bookingReducer.js).
export function bookingLink(service) {
  const params = new URLSearchParams({ service: service.code, from: 'warning-lights' })
  for (const [key, value] of Object.entries(service.details ?? {})) {
    if (value) params.set(key, value)
  }
  return `/customer/book?${params}`
}

// The upload rules (the same as the backend's ParseFilePipe)
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_PHOTO_MB = 5

// Button text of "Book this service", per ServiceCode
export const SERVICE_LABEL = {
  FUEL: 'fuel delivery',
  TYRE: 'tyre help',
  BATTERY: 'battery help',
  MECHANIC: 'a mechanic',
  TOWING: 'a tow truck',
}
