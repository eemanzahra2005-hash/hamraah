// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Link } from 'react-router-dom'
import { EmptyState } from '../../../components/EmptyState/EmptyState'
import { Skeleton } from '../../../components/Skeleton/Skeleton'
import { bookingLink, lightIcon, SERVICE_LABEL, severityOf } from '../../../config/warningLights'
import { SeverityPill } from './ResultPanel'
import styles from './WarningLights.module.scss'

// Day 12: every light Hamraah can explain (GET /warning-lights/guide),
// worst first. Useful on its own: it works before the model is trained,
// and when the detector is offline. <details> = open/close without any
// JavaScript, and keyboard + screen-reader friendly by default.
export function LightGuide({ guide, onRetry }) {
  if (guide.status === 'loading') {
    return (
      <div className={styles.guideGrid} aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} height={132} radius={12} />
        ))}
      </div>
    )
  }
  if (guide.status === 'error') {
    return (
      <EmptyState
        compact
        tone="danger"
        icon="bi-wifi-off"
        title="Could not load the guide"
        message={guide.error}
        action={
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={onRetry}>
            Try again
          </button>
        }
      />
    )
  }

  return (
    <ul className={`${styles.guideGrid} list-unstyled mb-0`}>
      {guide.items.map((light) => (
        <li
          key={light.key}
          className={`${styles.lightCard} ${styles.guideCard} ${styles[severityOf(light.severity).tone]}`}
        >
          <div className={styles.lightTop}>
            <span className={styles.lightIcon}>
              <i className={`bi ${lightIcon(light.key)}`} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h4 className={styles.lightName}>{light.name}</h4>
              <div className={styles.meta}>
                <SeverityPill severity={light.severity} />
              </div>
            </div>
          </div>
          <p className={styles.meaning}>{light.meaning}</p>
          <details>
            <summary>What to do</summary>
            <ol className={styles.steps}>
              {light.whatToDo.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </details>
          {light.service && (
            <div className={styles.guideFooter}>
              <Link to={bookingLink(light.service)} className="btn btn-sm btn-outline-primary">
                Book {SERVICE_LABEL[light.service.code] ?? 'this service'}
              </Link>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
