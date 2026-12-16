// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Link } from 'react-router-dom'
import styles from './PageHeader.module.scss'

// Title row of a dashboard page: optional "back" link, heading, a line of
// help text and buttons on the right (they wrap below on phones).
export function PageHeader({ title, subtitle, back, actions }) {
  return (
    <header className={styles.header}>
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className={styles.back}>
            <i className="bi bi-arrow-left" aria-hidden="true" /> {back.label}
          </Link>
        )}
        {/* h2: the topbar already holds the page's one h1 (the greeting) */}
        <h2 className={styles.title}>{title}</h2>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  )
}
