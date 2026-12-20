// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { STATUS_FLOW, STATUS_INFO } from '../../config/requestStatus'
import { formatTime } from '../../utils/format'
import styles from './StatusTimeline.module.scss'

// Vertical timeline of a request.
// - Steps that HAPPENED come from GET /requests/:id/history (time, note, who).
// - Steps still TO COME are drawn grey, so the customer sees what is next.
// The dots and the line between them are CSS pseudo-elements (::before and
// ::after on each <li>), not extra HTML elements.
// notes=false hides the "what to do now" text (the public track page: the
// family member is not the one who must tell the OTP).
// UI animations: the step happening NOW has a ring that keeps growing and
// fading (.hm-ping: transform + opacity only).
export function StatusTimeline({ history = [], status, notes = true }) {
  // The latest entry of each status (SEARCHING can appear twice after a retry)
  const done = new Map()
  for (const entry of history) done.set(entry.status, entry)

  const cancelled = status === 'CANCELLED'
  // Steps before the current one have happened, even without a history row
  // (the track page has no history; a failed history call shows the same)
  const reached = STATUS_FLOW.indexOf(status)
  const passed = (step) => !cancelled && STATUS_FLOW.indexOf(step) < reached
  const steps = cancelled ? [...STATUS_FLOW.filter((step) => done.has(step)), 'CANCELLED'] : STATUS_FLOW

  return (
    <ol className={styles.timeline}>
      {steps.map((step) => {
        const entry = done.get(step)
        const isCurrent = step === status
        const state = isCurrent
          ? step === 'CANCELLED'
            ? styles.cancelled
            : step === 'COMPLETED'
              ? styles.done
              : styles.current
          : entry || passed(step)
            ? styles.done
            : styles.todo
        return (
          <li key={step} className={`${styles.item} ${state}`} aria-current={isCurrent ? 'step' : undefined}>
            <div className={styles.head}>
              <span className={styles.label}>
                <i className={`bi ${STATUS_INFO[step].icon}`} aria-hidden="true" /> {STATUS_INFO[step].label}
              </span>
              {entry && <time dateTime={entry.at}>{formatTime(entry.at)}</time>}
            </div>
            {notes && (entry?.note || isCurrent) && (
              <p className={styles.note}>{entry?.note || STATUS_INFO[step].text}</p>
            )}
            {/* Only a step that is still running pulses (not a finished or cancelled request) */}
            {isCurrent && step !== 'COMPLETED' && step !== 'CANCELLED' && (
              <span className={`hm-ping ${styles.ping}`} aria-hidden="true" />
            )}
          </li>
        )
      })}
    </ol>
  )
}
