// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { initials } from '../../utils/format'
import styles from './Avatar.module.scss'

// UI round "professional tables": a round avatar with the person's
// initials ("Ayesha Khan" -> "AK"). Each name always gets the SAME colour
// (a small hash of the name picks one of the palette's colours), so a
// customer is recognisable from row to row. Every colour keeps white text
// above 4.5:1 contrast (WCAG AA); no orange, red or yellow (those mean
// warnings in this app).
const PALETTE = ['#2563eb', '#17345c', '#0e7490', '#0f766e', '#4f46e5', '#6d28d9', '#15803d', '#0369a1', '#475569']

// A string -> a number from 0 to PALETTE.length - 1 (same input, same output)
function colourIndex(name = '') {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return hash % PALETTE.length
}

// size: 'sm' (28 px, table cells) | 'md' (36 px) | 'lg' (56 px, drawer header)
// The avatar is decorative: the name is always written next to it.
export function Avatar({ name, size = 'md', icon, className = '' }) {
  return (
    <span
      className={`${styles.avatar} ${styles[size]} ${className}`}
      style={{ '--hm-avatar-bg': PALETTE[colourIndex(name)] }}
      aria-hidden="true"
    >
      {icon ? <i className={`bi ${icon}`} /> : initials(name) || '?'}
    </span>
  )
}
