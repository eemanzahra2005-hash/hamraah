// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import styles from './CountdownRing.module.scss'

const SIZE = 96
const STROKE = 8
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

// Day 10: the 45-second ring of a job offer, drawn with SVG.
// The trick: the circle's outline is ONE dash as long as the whole circle
// (stroke-dasharray). Moving that dash along (stroke-dashoffset) hides part
// of it, so the visible arc shrinks as the seconds run out.
//   left = seconds left, total = 45
// Colour: blue, then yellow under 15 s, red under 10 s (never orange).
export function CountdownRing({ left, total, size = SIZE }) {
  const fraction = total > 0 ? Math.min(1, Math.max(0, left / total)) : 0
  const seconds = Math.ceil(left)
  const tone = seconds <= 10 ? 'danger' : seconds <= 15 ? 'warning' : 'primary'

  return (
    <div
      className={`${styles.ring} ${styles[tone]}`}
      style={{ width: size, height: size }}
      role="timer"
      aria-label={`${seconds} seconds left to answer`}
    >
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
        <circle className={styles.track} cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} strokeWidth={STROKE} />
        <circle
          className={styles.arc}
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          strokeWidth={STROKE}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
        />
      </svg>
      <span className={styles.value} aria-hidden="true">
        <strong>{seconds}</strong>
        <small>sec</small>
      </span>
    </div>
  )
}
