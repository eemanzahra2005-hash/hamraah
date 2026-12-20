// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useFlipIndicator } from '../../hooks/useFlipIndicator'
import { formatNumber } from '../../utils/format'
import styles from './FilterChips.module.scss'

// UI round "professional tables": a row of filter chips with LIVE counts,
//   All 74 · Searching 3 · Accepted 2 · On the way 1 · ... · Cancelled 9
// and one blue pill that slides to the chosen chip (useFlipIndicator).
//
// options: [{ value: '', label: 'All', countKey: 'all', dot: 'info' }]
//   value     what onChange receives ('' = no filter)
//   countKey  which key of `counts` to show (default: value, or 'all')
//   dot       optional status colour (a Bootstrap tone) for a small dot
// counts: the `counts` object of the list answer (backend countBy). While
//   the first answer is on its way, a grey placeholder keeps each chip's
//   width (no jump when the numbers arrive).
// A number that changes (a live update) pops in again (key={count}).
// Accessibility: real buttons with aria-pressed ("Searching, 3, pressed"),
// inside a labelled group; they scroll sideways on a phone.
export function FilterChips({ label, options, value, onChange, counts, size }) {
  const signature = options.map((option) => counts?.[keyOf(option)] ?? '').join(',')
  const ref = useFlipIndicator(`${value}|${signature}`)

  return (
    <div ref={ref} className={`${styles.chips} ${size === 'sm' ? styles.small : ''}`} role="group" aria-label={label}>
      <span className={styles.indicator} data-indicator aria-hidden="true" />
      {options.map((option) => {
        const active = value === option.value
        const count = counts?.[keyOf(option)]
        return (
          <button
            key={option.value || 'all'}
            type="button"
            className={`${styles.chip} ${active ? styles.active : ''}`}
            aria-pressed={active}
            onClick={() => onChange(option.value)}
          >
            {option.dot && <span className={styles.dot} data-tone={option.dot} aria-hidden="true" />}
            {option.icon && <i className={`bi ${option.icon}`} aria-hidden="true" />}
            <span>{option.label}</span>
            {counts ? (
              <span key={count} className={styles.count}>
                {formatNumber(count ?? 0)}
              </span>
            ) : (
              <span className={styles.countPlaceholder} aria-hidden="true" />
            )}
          </button>
        )
      })}
    </div>
  )
}

const keyOf = (option) => option.countKey ?? (option.value === '' ? 'all' : option.value)
