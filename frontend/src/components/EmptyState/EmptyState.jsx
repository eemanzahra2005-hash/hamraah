// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Icon3DOrBootstrap } from '../Icon3D/Icon3D'
import styles from './EmptyState.module.scss'

// Friendly message when a list is empty or failed to load, with an optional
// button (e.g. "Try again"). tone="danger" for errors.
// 3D icons: the Bootstrap name (bi-wifi-off, bi-search ...) becomes its 3D
// icon via the table in Icon3D/icons3d.js; the circle stays as its stage.
export function EmptyState({ icon = 'bi-inbox', title, message, action, tone = 'primary', compact = false }) {
  return (
    <div className={`${styles.empty} ${compact ? styles.compact : ''}`} role={tone === 'danger' ? 'alert' : undefined}>
      <div className={`${styles.iconWrap} ${styles[tone]}`}>
        <Icon3DOrBootstrap icon={icon} size={compact ? 34 : 44} />
      </div>
      <h3 className={styles.title}>{title}</h3>
      {message && <p className={styles.message}>{message}</p>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  )
}
