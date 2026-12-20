// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { LogoDraw } from '../BrandLogo/LogoDraw'
import styles from './PageLoader.module.scss'

// Full-page loading state: shown while a lazy page downloads (Suspense)
// and while saved tokens are checked on start-up.
// Logo + sidebar animations: the logo draws itself (LogoDraw, an SVG stroke
// animation), a soft ring then breathes behind it, and a dashed road line
// moves underneath. When the page is ready it replaces this screen and
// plays its own entrance (fade-up, sidebar slide-in).
export function PageLoader({ label = 'Loading Hamraah…' }) {
  return (
    <div className={styles.loader} role="status" aria-live="polite">
      <span className={styles.logo}>
        <LogoDraw />
      </span>
      <span className="hm-road" aria-hidden="true" />
      <span className={styles.label}>{label}</span>
    </div>
  )
}
