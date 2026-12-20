// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { pktDaysAgo, pktDayLabel, pktToday } from './format'

// UI round "professional tables": the date presets of the lists
// (components/DatePresets) and the text of their "active filter" chip.
export const DATE_PRESETS = [
  { key: 'today', label: 'Today', days: 0 },
  { key: '7d', label: '7 days', days: 6 },
  { key: '30d', label: '30 days', days: 29 },
]

// Which preset a from/to pair is (for the chip label), or null
export function presetOf(from, to) {
  if (!from || to !== pktToday()) return null
  return DATE_PRESETS.find((preset) => pktDaysAgo(preset.days) === from) ?? null
}

// "Today", "Last 7 days", "12 Dec – 19 Dec", "From 12 Dec", "Until 19 Dec"
export function describeRange(from, to) {
  const preset = presetOf(from, to)
  if (preset) return preset.days === 0 ? 'Today' : `Last ${preset.label}`
  const day = (date) => pktDayLabel(date, { day: 'numeric', month: 'short' })
  if (from && to) return from === to ? day(from) : `${day(from)} – ${day(to)}`
  if (from) return `From ${day(from)}`
  return `Until ${day(to)}`
}
