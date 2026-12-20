// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// How each service looks in the UI. The NAMES, descriptions and prices come
// live from GET /api/service-types; only the icon and colour are decided here,
// keyed by the backend's ServiceCode enum.
// icon = the small flat Bootstrap icon (inline in rows and chips);
// icon3d = the 3D icon (components/Icon3D) on cards, tiles and charts.
// Colours are CSS variables of the palette (no orange anywhere).

export const SERVICE_STYLE = {
  FUEL: { icon: 'bi-fuel-pump-fill', icon3d: 'fuel', color: 'var(--bs-primary)' },
  TYRE: { icon: 'bi-vinyl-fill', icon3d: 'wheel', color: 'var(--hm-navy-700)' },
  BATTERY: { icon: 'bi-battery-charging', icon3d: 'battery', color: 'var(--bs-success)' },
  MECHANIC: { icon: 'bi-wrench-adjustable', icon3d: 'wrench', color: 'var(--bs-info)' },
  TOWING: { icon: 'bi-truck-flatbed', icon3d: 'tow-truck', color: 'var(--bs-indigo)' },
}

export const serviceStyle = (code) =>
  SERVICE_STYLE[code] ?? { icon: 'bi-tools', icon3d: 'tools', color: 'var(--bs-primary)' }

// Landing page "Features" grid (spec of the project): the 5 services, then
// the 5 smart tools. icon = a 3D icon name (components/Icon3D).
export const FEATURES = [
  {
    icon: 'fuel',
    title: 'Fuel delivery',
    text: 'Out of petrol? A rider from an approved pump brings the litres you need, paid for before the rider leaves the pump.',
  },
  {
    icon: 'wheel',
    title: 'Tyre service',
    text: 'Puncture, burst or low pressure — tube or tubeless, car or bike, fixed where you stopped.',
  },
  {
    icon: 'battery',
    title: 'Battery help',
    text: 'A jump-start in minutes, or a new battery fitted on the spot.',
  },
  {
    icon: 'wrench',
    title: 'Mobile mechanic',
    text: 'Engine will not start, overheating, brakes or a strange noise: a verified mechanic comes to you.',
  },
  {
    icon: 'tow-truck',
    title: 'Towing',
    text: 'When it cannot be fixed on the road, a tow truck takes your vehicle to the workshop you choose.',
  },
  {
    icon: 'traffic-light',
    title: 'Warning-light detector',
    text: 'Snap the light on your dashboard and Hamraah explains what it means and whether it is safe to drive.',
    tone: 'warning',
  },
  {
    icon: 'microphone',
    title: 'Voice booking',
    text: '“Meri gaari ka tyre puncture hai” — speak in Urdu, Roman Urdu or English and the form fills itself.',
  },
  {
    icon: 'rain',
    title: 'Weather alerts',
    text: 'Fog on the motorway, smog or heavy rain on your route: you are warned before you set off.',
  },
  {
    icon: 'pin',
    title: 'Live tracking',
    text: 'Watch your provider come to you on the map, check the OTP, and share the trip with your family.',
  },
  {
    icon: 'trophy',
    title: 'Top providers',
    text: 'Ratings, badges and a monthly leaderboard, so the best mechanics and riders are easy to find.',
  },
]
