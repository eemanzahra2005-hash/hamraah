// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Display helpers. Intl.NumberFormat / DateTimeFormat are built into the
// browser and format numbers and dates the Pakistani way.

const pkr = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 })

// 1500 -> "PKR 1,500"
export const formatPKR = (amount) => `PKR ${pkr.format(Number(amount) || 0)}`

// 1234 -> "1,234"
export const formatNumber = (value) => pkr.format(Number(value) || 0)

// ISO date -> "16 Dec 2026, 9:42 pm"
export const formatDateTime = (iso) =>
  new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))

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
