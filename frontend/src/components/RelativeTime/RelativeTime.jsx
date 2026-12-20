// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useNow } from '../../hooks/useNow'
import { formatDateTime, timeAgo } from '../../utils/format'
import styles from './RelativeTime.module.scss'

// UI round "professional tables": "4 hours ago", with the exact date and
// time in a small tooltip on hover (and on keyboard focus: tabIndex 0).
// <time dateTime="2026-12-21T09:42:00Z"> is the HTML element for a moment in
// time: browsers and search engines read the machine-readable value. Screen
// readers hear both: "4 hours ago (21 Dec 2026, 9:42 pm)".
// The text updates by itself: useNow() is one shared clock for the page.
export function RelativeTime({ iso, focusable = false, className = '' }) {
  const now = useNow()
  if (!iso) return <span className="text-muted-hm">—</span>
  const exact = formatDateTime(iso)
  return (
    <time
      dateTime={iso}
      className={`${styles.time} ${className}`}
      data-tip={exact}
      tabIndex={focusable ? 0 : undefined}
    >
      {timeAgo(iso, now)}
      <span className="visually-hidden"> ({exact})</span>
    </time>
  )
}
