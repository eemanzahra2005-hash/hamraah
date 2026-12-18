// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Link } from 'react-router-dom'
import { bookingLink, lightIcon, SERVICE_LABEL, SEVERITY, severityOf } from '../../../config/warningLights'
import styles from './WarningLights.module.scss'

// Day 12: the answer of POST /warning-lights/scan, worst light first:
// 1. a coloured summary (the worst severity) with "Book this service"
// 2. Hamraah's short explanation (Gemini or the offline rules)
// 3. one card per light: meaning, what to do, its own booking button
// Hovering or focusing a card highlights its box on the photo (onActivate).
export function ResultPanel({ result, activeKey, onActivate }) {
  const { lights, severity, suggestedService, explanation } = result

  if (lights.length === 0) {
    return (
      <div className={styles.explanation} role="status">
        <h3 className="h6 mb-1">
          <i className="bi bi-check-circle-fill text-success me-2" aria-hidden="true" />
          No warning lights found
        </h3>
        <p className="text-muted-hm small">
          Nothing was recognised on this photo. If a light is on, try again with the engine running (ignition on),
          closer to the dashboard and without glare. You can also find the symbol in the guide below.
        </p>
      </div>
    )
  }

  const worst = severityOf(severity)
  return (
    <div className="d-flex flex-column gap-3">
      <section className={`${styles.summary} ${styles[worst.tone]}`} aria-label="Result" role="alert">
        <div className={styles.summaryTop}>
          <i className={`bi ${worst.icon}`} aria-hidden="true" />
          <div>
            <h3>{worst.headline}</h3>
            <p>
              {lights.length === 1 ? '1 warning light' : `${lights.length} warning lights`} found. {worst.hint}
            </p>
          </div>
        </div>
        {suggestedService && (
          <Link
            to={bookingLink(suggestedService)}
            className={`btn ${worst.tone === 'warning' ? 'btn-dark' : 'btn-light'} ${styles.summaryButton}`}
          >
            <i className="bi bi-lightning-charge-fill me-1" aria-hidden="true" />
            Book {SERVICE_LABEL[suggestedService.code] ?? 'this service'}
          </Link>
        )}
      </section>

      <section className={styles.explanation} aria-label="Hamraah explains">
        <div className={styles.explanationTitle}>
          <span>
            <i className="bi bi-stars me-1 text-primary" aria-hidden="true" />
            Hamraah explains
          </span>
          <span className={styles.providerTag}>
            {explanation.provider === 'gemini' ? 'Google Gemini' : 'Hamraah rules'}
          </span>
        </div>
        <p>{explanation.text}</p>
      </section>

      <ul className={styles.cards} aria-label="Warning lights found">
        {lights.map((light) => (
          <LightCard key={light.key} light={light} active={activeKey === light.key} onActivate={onActivate} />
        ))}
      </ul>
    </div>
  )
}

function LightCard({ light, active, onActivate }) {
  const look = severityOf(light.severity)
  const activate = () => onActivate?.(light.key)
  const deactivate = () => onActivate?.(null)
  return (
    <li
      className={`${styles.lightCard} ${styles[look.tone]} ${active ? styles.active : ''}`}
      onMouseEnter={activate}
      onMouseLeave={deactivate}
      onFocus={activate}
      onBlur={deactivate}
    >
      <div className={styles.lightTop}>
        <span className={styles.lightIcon}>
          <i className={`bi ${lightIcon(light.key)}`} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h4 className={styles.lightName}>{light.name}</h4>
          <div className={styles.meta}>
            <SeverityPill severity={light.severity} />
            <span>{Math.round(light.confidence * 100)}% sure</span>
            {!light.known && <span>Model label: {light.classes.join(', ')}</span>}
          </div>
        </div>
      </div>
      <p className={styles.meaning}>{light.meaning}</p>
      <p className={styles.stepsTitle}>What to do</p>
      <ol className={styles.steps}>
        {light.whatToDo.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {light.service && (
        <div className={styles.cardFooter}>
          <span className="small text-muted-hm">Hamraah can help with this.</span>
          <Link to={bookingLink(light.service)} className="btn btn-sm btn-outline-primary">
            Book {SERVICE_LABEL[light.service.code] ?? 'this service'}
          </Link>
        </div>
      )}
    </li>
  )
}

// "STOP NOW" / "SERVICE SOON" / "INFO" in the severity colour
export function SeverityPill({ severity }) {
  const look = SEVERITY[severity]
  if (!look) return null
  return (
    <span className={`${styles.pill} ${styles[look.tone]}`}>
      <i className={`bi ${look.icon}`} aria-hidden="true" />
      {look.label}
    </span>
  )
}
