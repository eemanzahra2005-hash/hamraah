// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// Logo + sidebar animations: can this dashboard value count up, and how is
// its number written? StatCard gets ready-made text such as "PKR 1,149.55",
// "92%", "4.8" or 12, and also text that is NOT one number ("3/5", "2 / 4",
// "—", "New"). Only a value with exactly one number in it counts up.
//
//   parseCountable('PKR 1,149.55')
//   -> { prefix: 'PKR ', end: 1149.55, suffix: '', decimals: 2, grouping: true }
//
// Regular expression: (text without digits)(the number)(text without digits)
const ONE_NUMBER = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(\D*)$/

export function parseCountable(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null
    const decimals = String(value).split('.')[1]?.length ?? 0
    // React shows a plain number without commas (12345), so no grouping
    return { prefix: '', end: value, suffix: '', decimals, grouping: false }
  }
  if (typeof value !== 'string') return null

  const match = ONE_NUMBER.exec(value)
  if (!match) return null
  const [, prefix, number, suffix] = match
  const [whole, fraction = ''] = number.split('.')
  return {
    prefix,
    end: Number(number.replaceAll(',', '')),
    suffix,
    decimals: fraction.length,
    // "1,500" has commas; "2026" without commas stays without them
    grouping: whole.includes(',') || whole.length < 4,
  }
}
