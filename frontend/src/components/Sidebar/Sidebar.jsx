// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { NAVIGATION } from '../../config/navigation'
import { ROLE_INFO } from '../../config/roles'
import { useSlidingIndicator } from '../../hooks/useSlidingIndicator'
import { BrandLogo } from '../BrandLogo/BrandLogo'
import styles from './Sidebar.module.scss'

// Navy sidebar of the dashboards. The links depend on the role
// (config/navigation.js). On phones it slides in as a drawer: `open` and
// `onClose` come from DashboardLayout.
// UI animations: ONE highlight slides to the current page's link
// (useSlidingIndicator measures the link marked aria-current="page" by
// NavLink; the CSS moves .nav::before / ::after there with a transform).
export function Sidebar({ role, open, onClose }) {
  // Day 10: `hidden` links are reached from buttons, not from the sidebar
  const items = (NAVIGATION[role] ?? []).filter((item) => !item.hidden)
  const { pathname } = useLocation()
  const navRef = useSlidingIndicator(pathname)

  // Day 13 (keyboard): when the drawer opens, focus moves to its close
  // button and Escape closes it; when it closes, focus goes back to the
  // button that opened it (the menu button), like a dialog.
  // onClose is a new function on every render of the layout, so it is kept
  // in a ref: the effect then depends on `open` only and does not re-run
  // (and steal the focus) on every render.
  const closeButton = useRef(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  useEffect(() => {
    if (!open) return undefined
    const opener = document.activeElement
    closeButton.current?.focus()
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      opener?.focus?.()
    }
  }, [open])

  return (
    <>
      {/* Dark overlay behind the drawer on phones; click to close */}
      <div className={`${styles.overlay} ${open ? styles.overlayShow : ''}`} onClick={onClose} aria-hidden="true" />

      <aside
        id="dashboard-sidebar"
        className={`${styles.sidebar} ${open ? styles.open : ''}`}
        aria-label="Dashboard navigation"
      >
        <div className={styles.brandRow}>
          <BrandLogo tone="light" to={ROLE_INFO[role]?.home ?? '/'} />
          <button type="button" ref={closeButton} className={styles.close} onClick={onClose} aria-label="Close menu">
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>

        <div className={styles.roleChip}>
          <i className={`bi ${ROLE_INFO[role]?.icon}`} aria-hidden="true" />
          {ROLE_INFO[role]?.label} workspace
        </div>

        <nav className={styles.nav} ref={navRef}>
          <ul>
            {items.map((item) =>
              item.soon ? (
                <li key={item.label}>
                  <span
                    className={`${styles.link} ${styles.disabled}`}
                    aria-disabled="true"
                    title="Coming in the next build"
                  >
                    <i className={`bi ${item.icon}`} aria-hidden="true" />
                    <span className={styles.label}>{item.label}</span>
                    <span className={styles.soon}>Soon</span>
                  </span>
                </li>
              ) : (
                <li key={item.label}>
                  {/* NavLink adds the "active" state when the URL matches */}
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onClose}
                    className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
                  >
                    <i className={`bi ${item.icon}`} aria-hidden="true" />
                    <span className={styles.label}>{item.label}</span>
                  </NavLink>
                </li>
              ),
            )}
          </ul>
        </nav>

        <div className={styles.help}>
          <div className={styles.helpIcon}>
            <i className="bi bi-shield-check" aria-hidden="true" />
          </div>
          <p>
            Stuck in danger? Call <strong>1122</strong> or Motorway Police <strong>130</strong>.
          </p>
        </div>
      </aside>
    </>
  )
}
