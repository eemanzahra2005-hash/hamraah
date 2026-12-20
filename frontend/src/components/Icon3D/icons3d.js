// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// 3D icons: the list of icons and the table that turns old Bootstrap Icon
// names into 3D ones.
//
// The pictures are Microsoft Fluent Emoji (3D style, MIT licence), saved as
// 128 x 128 WebP files in src/assets/icons3d/ (about 3 KB each, credits and
// licence in that folder's README.md).
//
// import.meta.glob (a Vite feature) finds every .webp file in the folder at
// build time, so adding an icon = dropping a file in the folder. eager: the
// URLs are known at once (no await). "?no-inline": most icons are under 4 KB
// and Vite would otherwise paste them into the JavaScript as base64 text,
// making every page's script bigger; as separate files they are only
// downloaded when shown, and then cached.
const files = import.meta.glob('../../assets/icons3d/*.webp', {
  eager: true,
  import: 'default',
  query: '?no-inline',
})

// { users: '/assets/users-a1b2c3.webp', fuel: '/assets/fuel-d4e5f6.webp', ... }
export const ICON_3D_URLS = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.split('/').pop().replace('.webp', ''), url]),
)

// Most of the app was written with Bootstrap Icon names ("bi-people-fill").
// This table gives each meaningful one its 3D icon, so the sidebar, empty
// states and notifications switch to 3D without changing every page.
// Tiny UI icons (close, arrows, chevrons, input icons) are NOT in the table,
// so they stay Bootstrap Icons.
export const FROM_BOOTSTRAP = {
  // sidebar
  'bi-grid-1x2-fill': 'chart',
  'bi-speedometer2': 'chart',
  'bi-lightning-charge-fill': 'calendar',
  'bi-exclamation-octagon-fill': 'traffic-light',
  'bi-clock-history': 'notepad',
  'bi-car-front-fill': 'car',
  'bi-car-front': 'car',
  'bi-wallet2': 'card',
  'bi-telephone-fill': 'phone',
  'bi-trophy-fill': 'trophy',
  'bi-trophy': 'trophy',
  'bi-person-circle': 'person',
  'bi-signpost-split': 'road',
  'bi-signpost-split-fill': 'road',
  'bi-signpost-2': 'road',
  'bi-cash-stack': 'banknote',
  'bi-cash-coin': 'banknote',
  'bi-star-fill': 'star',
  'bi-star': 'star',
  'bi-person-badge': 'id-card',
  'bi-shield-lock': 'shield',
  'bi-shield-lock-fill': 'shield',
  'bi-shield-check': 'shield',
  'bi-ui-checks': 'check',
  'bi-people-fill': 'users',
  'bi-people': 'users',
  'bi-shop': 'store',
  'bi-patch-check-fill': 'id-card',
  'bi-patch-check': 'check',
  'bi-sign-stop-fill': 'sos',
  'bi-receipt': 'receipt',
  'bi-receipt-cutoff': 'receipt',
  'bi-sliders': 'gear',
  // stats
  'bi-broadcast': 'live',
  'bi-check2-circle': 'check',
  'bi-check2-all': 'check',
  'bi-clipboard-check': 'check',
  'bi-graph-up-arrow': 'chart-up',
  'bi-percent': 'money-wings',
  'bi-person-check-fill': 'mechanic',
  'bi-hand-thumbs-up-fill': 'thumbs-up',
  'bi-credit-card-fill': 'card',
  // services and features
  'bi-fuel-pump': 'fuel',
  'bi-fuel-pump-fill': 'fuel',
  'bi-vinyl-fill': 'wheel',
  'bi-battery-charging': 'battery',
  'bi-wrench-adjustable': 'wrench',
  'bi-truck-flatbed': 'tow-truck',
  'bi-tools': 'tools',
  'bi-mic-fill': 'microphone',
  'bi-cloud-fog2-fill': 'rain',
  'bi-geo-alt-fill': 'pin',
  // empty states
  'bi-wifi-off': 'plug',
  'bi-cloud-slash': 'plug',
  'bi-power': 'plug',
  'bi-exclamation-triangle': 'alert',
  'bi-bug-fill': 'bug',
  'bi-search': 'search',
  'bi-funnel': 'search',
  'bi-inbox': 'inbox',
  'bi-calendar-x': 'calendar',
  'bi-hourglass-split': 'hourglass',
  'bi-flag-fill': 'finish',
  'bi-x-circle': 'cross',
  'bi-person-x': 'person',
  'bi-map': 'map',
  'bi-briefcase': 'road',
  'bi-camera': 'camera',
  'bi-chat-square-heart': 'speech',
  'bi-clipboard': 'notepad',
  'bi-cup-hot': 'coffee',
  'bi-hand-index': 'info',
  'bi-link-45deg': 'link',
}

// The 3D icon for a name: a 3D name ("fuel") or a Bootstrap name that is in
// the table ("bi-fuel-pump-fill"). null = keep the Bootstrap icon.
export function icon3dName(icon) {
  if (!icon) return null
  if (ICON_3D_URLS[icon]) return icon
  const name = FROM_BOOTSTRAP[icon]
  return name && ICON_3D_URLS[name] ? name : null
}
