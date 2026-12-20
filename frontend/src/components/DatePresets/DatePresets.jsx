// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useId, useState } from 'react'
import { DATE_PRESETS, presetOf } from '../../utils/dateRange'
import { pktDaysAgo, pktToday } from '../../utils/format'
import styles from './DatePresets.module.scss'

// UI round "professional tables": the date filter of a list.
//   [Today] [7 days] [30 days] [Custom]
// A preset sets ?from=&to= (Pakistan dates, the backend counts a date as
// the whole day), clicking it again removes it. "Custom" shows the two
// date boxes for any range. The backend refuses from > to (400), so the
// page checks it first (badRange) and shows a message instead of calling.
// The presets and their labels live in utils/dateRange.js.
export function DatePresets({ from, to, onChange, badRange = false }) {
  const id = useId()
  const preset = presetOf(from, to)
  const custom = Boolean((from || to) && !preset)
  const [open, setOpen] = useState(custom)
  const showInputs = open || custom
  const today = pktToday()

  return (
    <div className={styles.wrap}>
      <div className={styles.presets} role="group" aria-label="Date range">
        {DATE_PRESETS.map((item) => {
          const active = preset?.key === item.key
          return (
            <button
              key={item.key}
              type="button"
              className={`${styles.preset} ${active ? styles.active : ''}`}
              aria-pressed={active}
              onClick={() => {
                setOpen(false)
                onChange(active ? { from: '', to: '' } : { from: pktDaysAgo(item.days), to: today })
              }}
            >
              {item.label}
            </button>
          )
        })}
        <button
          type="button"
          className={`${styles.preset} ${showInputs ? styles.active : ''}`}
          aria-pressed={showInputs}
          aria-expanded={showInputs}
          aria-controls={`${id}-range`}
          onClick={() => setOpen((value) => !value)}
        >
          <i className="bi bi-calendar3 me-1" aria-hidden="true" />
          Custom
        </button>
      </div>
      {showInputs && (
        <div id={`${id}-range`} className={styles.range}>
          <label htmlFor={`${id}-from`} className="visually-hidden">
            From
          </label>
          <input
            id={`${id}-from`}
            type="date"
            className={`form-control form-control-sm ${badRange ? 'is-invalid' : ''}`}
            value={from}
            max={to || today}
            onChange={(event) => onChange({ from: event.target.value, to })}
            aria-describedby={badRange ? `${id}-error` : undefined}
          />
          <span aria-hidden="true">–</span>
          <label htmlFor={`${id}-to`} className="visually-hidden">
            To
          </label>
          <input
            id={`${id}-to`}
            type="date"
            className={`form-control form-control-sm ${badRange ? 'is-invalid' : ''}`}
            value={to}
            min={from || undefined}
            max={today}
            onChange={(event) => onChange({ from, to: event.target.value })}
            aria-describedby={badRange ? `${id}-error` : undefined}
          />
          {badRange && (
            <span id={`${id}-error`} className="small text-danger" role="alert">
              “From” must be on or before “To”.
            </span>
          )}
        </div>
      )}
    </div>
  )
}
