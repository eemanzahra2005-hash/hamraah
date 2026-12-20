// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { isMac, openCommandPalette } from '../../utils/commandPalette'
import { InstallAppButton } from '../InstallAppButton/InstallAppButton'
import { NotificationBell } from '../NotificationBell/NotificationBell'
import { ProfileDropdown } from '../ProfileDropdown/ProfileDropdown'
import { ThemeToggle } from '../ThemeToggle/ThemeToggle'
import styles from './Topbar.module.scss'

// Top bar of the dashboards: menu button (phones), page title, theme toggle,
// notifications bell and the profile dropdown.
// Day 13: aria-expanded tells a screen reader whether the drawer is open,
// aria-controls which element the button opens (the sidebar's id).
// UI round "professional tables": the search button opens the Ctrl+K
// command palette; aria-keyshortcuts tells screen readers the shortcut.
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
        <button
          type="button"
          className={styles.searchButton}
          onClick={openCommandPalette}
          // The name repeats the visible text ("Search… Ctrl K"): speech
          // users say what they see (WCAG 2.5.3 Label in Name)
          aria-label={`Search, ${isMac() ? '⌘' : 'Ctrl'} K`}
          aria-keyshortcuts={isMac() ? 'Meta+K' : 'Control+K'}
          title={`Search (${isMac() ? '⌘' : 'Ctrl'}+K)`}
        >
          <i className="bi bi-search" aria-hidden="true" />
          <span className={styles.searchText}>Search…</span>
          <kbd className={styles.searchKey} aria-hidden="true">
            {isMac() ? '⌘' : 'Ctrl'} K
          </kbd>
        </button>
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
