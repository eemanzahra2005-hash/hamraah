// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { InstallAppButton } from '../InstallAppButton/InstallAppButton'
import { NotificationBell } from '../NotificationBell/NotificationBell'
import { ProfileDropdown } from '../ProfileDropdown/ProfileDropdown'
import { ThemeToggle } from '../ThemeToggle/ThemeToggle'
import styles from './Topbar.module.scss'

// Top bar of the dashboards: menu button (phones), page title, theme toggle,
// notifications bell and the profile dropdown.
// Day 13: aria-expanded tells a screen reader whether the drawer is open,
// aria-controls which element the button opens (the sidebar's id).
export function Topbar({ title, subtitle, onMenuClick, menuOpen = false }) {
  return (
    <header className={styles.topbar}>
      <button
        type="button"
        className={styles.menuButton}
        onClick={onMenuClick}
        aria-label="Open menu"
        aria-expanded={menuOpen}
        aria-controls="dashboard-sidebar"
      >
        <i className="bi bi-list" aria-hidden="true" />
      </button>

      <div className={styles.titles}>
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>

      <div className={styles.actions}>
        <ThemeToggle />
        {/* Day 13: icon-only "Install app" (hidden unless installable) */}
        <InstallAppButton compact />
        {/* Day 8: live notifications (Socket.io + polling fallback) */}
        <NotificationBell />
        <ProfileDropdown />
      </div>
    </header>
  )
}
