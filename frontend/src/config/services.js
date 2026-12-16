// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// How each service looks in the UI. The NAMES, descriptions and prices come
// live from GET /api/service-types; only the icon and colour are decided here,
// keyed by the backend's ServiceCode enum.
// Colours are CSS variables of the palette (no orange anywhere).

export const SERVICE_STYLE = {
  FUEL: { icon: 'bi-fuel-pump-fill', color: 'var(--bs-primary)' },
  TYRE: { icon: 'bi-vinyl-fill', color: 'var(--hm-navy-700)' },
  BATTERY: { icon: 'bi-battery-charging', color: 'var(--bs-success)' },
  MECHANIC: { icon: 'bi-wrench-adjustable', color: 'var(--bs-info)' },
  TOWING: { icon: 'bi-truck-flatbed', color: 'var(--bs-indigo)' },
}

export const serviceStyle = (code) => SERVICE_STYLE[code] ?? { icon: 'bi-tools', color: 'var(--bs-primary)' }

// Landing page "Features" grid (spec of the project)
export const FEATURES = [
  {
    icon: 'bi-fuel-pump-fill',
    title: 'Fuel delivery',
    text: 'Out of petrol? A rider from an approved pump brings the litres you need, paid for before the rider leaves the pump.',
  },
  {
    icon: 'bi-vinyl-fill',
    title: 'Tyre service',
    text: 'Puncture, burst or low pressure — tube or tubeless, car or bike, fixed where you stopped.',
  },
  {
    icon: 'bi-battery-charging',
    title: 'Battery help',
    text: 'A jump-start in minutes, or a new battery fitted on the spot.',
  },
  {
    icon: 'bi-wrench-adjustable',
    title: 'Mobile mechanic',
    text: 'Engine will not start, overheating, brakes or a strange noise: a verified mechanic comes to you.',
  },
  {
    icon: 'bi-truck-flatbed',
    title: 'Towing',
    text: 'When it cannot be fixed on the road, a tow truck takes your vehicle to the workshop you choose.',
  },
  {
    icon: 'bi-exclamation-octagon-fill',
    title: 'Warning-light detector',
    text: 'Snap the light on your dashboard and Hamraah explains what it means and whether it is safe to drive.',
    tone: 'warning',
  },
  {
    icon: 'bi-mic-fill',
    title: 'Voice booking',
    text: '“Meri gaari ka tyre puncture hai” — speak in Urdu, Roman Urdu or English and the form fills itself.',
  },
  {
    icon: 'bi-cloud-fog2-fill',
    title: 'Weather alerts',
    text: 'Fog on the motorway, smog or heavy rain on your route: you are warned before you set off.',
  },
]
