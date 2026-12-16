// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { NotificationBell } from '../NotificationBell/NotificationBell'
import { ProfileDropdown } from '../ProfileDropdown/ProfileDropdown'
import { ThemeToggle } from '../ThemeToggle/ThemeToggle'
import styles from './Topbar.module.scss'

// Top bar of the dashboards: menu button (phones), page title, theme toggle,
// notifications bell and the profile dropdown.
export function Topbar({ title, subtitle, onMenuClick }) {
  return (
    <header className={styles.topbar}>
      <button type="button" className={styles.menuButton} onClick={onMenuClick} aria-label="Open menu">
        <i className="bi bi-list" aria-hidden="true" />
      </button>

      <div className={styles.titles}>
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>

      <div className={styles.actions}>
        <ThemeToggle />
        {/* Day 8: live notifications (Socket.io + polling fallback) */}
        <NotificationBell />
        <ProfileDropdown />
      </div>
    </header>
  )
}
