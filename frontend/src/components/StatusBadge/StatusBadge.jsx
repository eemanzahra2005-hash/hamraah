// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { humanize } from '../../utils/format'
import styles from './StatusBadge.module.scss'

// Colour of each RequestStatus (backend/src/common/enums.ts). Bootstrap's
// "subtle" badges keep enough contrast in light and dark mode.
const TONE = {
  REQUESTED: 'info',
  SEARCHING: 'info',
  ACCEPTED: 'primary',
  ON_THE_WAY: 'primary',
  ARRIVED: 'primary',
  IN_PROGRESS: 'primary',
  COMPLETED: 'success',
  CANCELLED: 'secondary',
}

// UI round "professional tables": a LIVE badge.
//  - Every badge starts with a small status dot (like Linear or Vercel).
//  - SEARCHING: the dot sends out a ring again and again ("still looking").
//  - ON_THE_WAY: the dot drives along a little road inside the badge.
//  - When the status CHANGES while the page is open (a socket event), the
//    badge pops in with its new colour instead of switching silently.
// How "changed" is known: useState(status) remembers the FIRST status this
// badge showed. A different status = a change, and key={status} makes React
// mount a new <span>, so its CSS entrance animation plays once.
// All motion is transform / opacity; reduced motion keeps the still dot.
// live={false}: no moving parts (e.g. a long history list).
export function StatusBadge({ status, live = true }) {
  const [initial] = useState(status)
  const changed = status !== initial
  const tone = TONE[status] ?? 'secondary'
  const motion = live ? MOTION[status] : null

  return (
    <span
      key={changed ? status : 'first'}
      className={`badge rounded-pill bg-${tone}-subtle text-${tone}-emphasis border border-${tone}-subtle ${styles.badge} ${
        changed ? styles.changed : ''
      }`}
      data-status={status}
    >
      {motion === 'road' ? (
        <span className={styles.road} aria-hidden="true">
          <span className={styles.mover} />
        </span>
      ) : (
        <span className={`${styles.dot} ${motion === 'pulse' ? styles.pulse : ''}`} aria-hidden="true" />
      )}
      {humanize(status)}
    </span>
  )
}

const MOTION = { SEARCHING: 'pulse', REQUESTED: 'pulse', ON_THE_WAY: 'road' }
