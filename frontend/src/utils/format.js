// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Display helpers. Intl.NumberFormat / DateTimeFormat are built into the
// browser and format numbers and dates the Pakistani way.

// Money keeps its paisa (the backend works in paisa: 1,149.55 stays 1,149.55)
const pkr = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 })
const whole = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 })

// 1500 -> "PKR 1,500"; 1149.55 -> "PKR 1,149.55"
export const formatPKR = (amount) => `PKR ${pkr.format(Number(amount) || 0)}`

// 1234 -> "1,234"
export const formatNumber = (value) => whole.format(Number(value) || 0)

// UI round "professional tables": the date formatters are built ONCE, like
// pkr above. Building an Intl.DateTimeFormat loads locale data and is slow
// (about 0.5 ms each on a phone); every "4 hours ago" cell calls
// formatDateTime for its hover title, so a 20-row page built 20+ of them on
// every render (a profile of the list page showed ~200 ms at 4x CPU).
const dateTime = new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short' })
const timeOnly = new Intl.DateTimeFormat('en-PK', { timeStyle: 'short' })

// ISO date -> "16 Dec 2026, 9:42 pm"
export const formatDateTime = (iso) => dateTime.format(new Date(iso))

// ISO date -> "9:42 pm"
export const formatTime = (iso) => timeOnly.format(new Date(iso))

// "5 minutes ago", "2 hours ago", "yesterday" (notifications, tables).
// UI round "professional tables": + weeks, months and years, so an old
// request says "3 months ago" instead of "94 days ago".
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const STEPS = [
  [60, 1, 'second'], // under a minute: "just now" (below)
  [3600, 60, 'minute'],
  [86_400, 3600, 'hour'],
  [7 * 86_400, 86_400, 'day'],
  [30 * 86_400, 7 * 86_400, 'week'],
  [365 * 86_400, 30 * 86_400, 'month'],
  [Infinity, 365 * 86_400, 'year'],
]
export function timeAgo(iso, now = Date.now()) {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000)
  const abs = Math.abs(seconds)
  if (abs < 60) return 'just now'
  const [, size, unit] = STEPS.find(([limit]) => abs < limit)
  return relative.format(Math.round(seconds / size), unit)
}

// Day 9: road distance left: "350 m" under 1 km, "2.4 km" above
export const formatDistance = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`)

// "1b9d6bcd-..." -> "#1B9D6BCD" (the backend uses the same short number on invoices)
export const shortId = (id = '') => `#${id.slice(0, 8).toUpperCase()}`

// "Good morning" / "Good afternoon" / "Good evening" for the dashboard header
export function greeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

// "Ayesha Khan" -> "AK" (avatar initials)
export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')

// plural(1, 'business', 'businesses') -> "1 business"; plural(3, ...) -> "3 businesses"
export const plural = (count, one, many) => `${formatNumber(count)} ${Number(count) === 1 ? one : many}`

// "ON_THE_WAY" -> "On the way"
export const humanize = (value = '') => {
  const text = value.replaceAll('_', ' ').toLowerCase()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// The uploads folder is served by the backend WITHOUT the /api prefix:
// "/uploads/receipt-1.png" -> "http://localhost:4000/uploads/receipt-1.png"
export const backendFileUrl = (path) => {
  if (!path || /^https?:\/\//.test(path)) return path
  const origin = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api').replace(/\/api\/?$/, '')
  return `${origin}${path.startsWith('/') ? '' : '/'}${path}`
}

// Day 11: uploads are images (shown and zoomed) or PDFs (shown in a frame)
export const isImageFile = (url) => /\.(jpe?g|png|webp)$/i.test(url ?? '')

// Day 11 (from the Day 10 earnings page): a Pakistan date from the server,
// "2026-12-14", -> "Mon 14" for a chart label. Noon PKT, so no time zone
// can move it to another day.
export const pktDayLabel = (date, options = { weekday: 'short', day: 'numeric' }) =>
  new Date(`${date}T12:00:00+05:00`).toLocaleDateString('en-PK', { ...options, timeZone: 'Asia/Karachi' })

// Day 11: today's date in Pakistan as "2026-12-18" (for ?from= filters)
export const pktToday = (now = new Date()) => new Date(now.getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10)

// UI round: the Pakistan date n days before today (date presets "7 days" =
// pktDaysAgo(6) .. today, seven calendar days including today)
export const pktDaysAgo = (days, now = new Date()) => pktToday(new Date(now.getTime() - days * 86_400_000))
