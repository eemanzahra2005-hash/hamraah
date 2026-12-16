// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import styles from './PageLoader.module.scss'

// Full-page loading state: shown while a lazy page downloads (Suspense)
// and while saved tokens are checked on start-up.
export function PageLoader({ label = 'Loading Hamraah…' }) {
  return (
    <div className={styles.loader} role="status" aria-live="polite">
      <span className={styles.road} aria-hidden="true" />
      <span className={styles.label}>{label}</span>
    </div>
  )
}
