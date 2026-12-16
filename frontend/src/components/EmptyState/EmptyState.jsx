// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import styles from './EmptyState.module.scss'

// Friendly message when a list is empty or failed to load, with an optional
// button (e.g. "Try again"). tone="danger" for errors.
export function EmptyState({ icon = 'bi-inbox', title, message, action, tone = 'primary', compact = false }) {
  return (
    <div className={`${styles.empty} ${compact ? styles.compact : ''}`} role={tone === 'danger' ? 'alert' : undefined}>
      <div className={`${styles.iconWrap} ${styles[tone]}`}>
        <i className={`bi ${icon}`} aria-hidden="true" />
      </div>
      <h3 className={styles.title}>{title}</h3>
      {message && <p className={styles.message}>{message}</p>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  )
}
