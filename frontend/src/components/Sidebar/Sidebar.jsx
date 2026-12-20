// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { NAVIGATION } from '../../config/navigation'
import { ROLE_INFO } from '../../config/roles'
import { useSlidingIndicator } from '../../hooks/useSlidingIndicator'
import { BrandLogo } from '../BrandLogo/BrandLogo'
import { Icon3DOrBootstrap } from '../Icon3D/Icon3D'
import styles from './Sidebar.module.scss'

// Navy sidebar of the dashboards. The links depend on the role
// (config/navigation.js). On phones it slides in as a drawer: `open` and
// `onClose` come from DashboardLayout.
// UI animations: ONE highlight slides to the current page's link
// (useSlidingIndicator measures the link marked aria-current="page" by
// NavLink; the CSS moves .nav::before / ::after there with a transform).
//
// Logo + sidebar animations (Sidebar.module.scss):
// - computers: the sidebar slides in when the dashboard opens, then the
//   links fade + slide in one by one (a stagger)
// - 3D icons + 3D logo: the menu icons are 3D (Icon3DOrBootstrap turns the
//   Bootstrap names of config/navigation.js into 3D icons). They do not
//   float: a column of moving icons would be hard to read.
// - hover: the link moves 4px right, its icon wiggles, a soft glow fades in
//   and a light shine sweeps across
// - collapse / expand (computers): `collapsed` and `onToggleCollapse` come
//   from DashboardLayout. Only transforms move: the sidebar slides 184px to
//   the left while everything INSIDE it (.inner) slides 184px to the right,
//   so the icons stay exactly where they are and only the edge moves, like
//   a narrowing panel. The labels fade out. A collapsed link shows its name
//   as a tooltip (title) and keeps it for screen readers.
// - the workspace badge shimmers; the help card's shield pulses and its
//   border glows
export function Sidebar({ role, open, onClose, collapsed = false, onToggleCollapse }) {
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
        className={`${styles.sidebar} ${open ? styles.open : ''} ${collapsed ? styles.collapsed : ''}`}
        aria-label="Dashboard navigation"
      >
        <div className={styles.inner}>
          <div className={styles.brandRow}>
            <BrandLogo tone="light" to={ROLE_INFO[role]?.home ?? '/'} />
            <button type="button" ref={closeButton} className={styles.close} onClick={onClose} aria-label="Close menu">
              <i className="bi bi-x-lg" aria-hidden="true" />
            </button>
          </div>

          <div className={styles.roleChip}>
            <i className={`bi ${ROLE_INFO[role]?.icon}`} aria-hidden="true" />
            <span className={styles.fade}>{ROLE_INFO[role]?.label} workspace</span>
          </div>

          <nav className={styles.nav} ref={navRef}>
            <ul>
              {items.map((item) =>
                item.soon ? (
                  <li key={item.label}>
                    <span
                      className={`${styles.link} ${styles.disabled}`}
                      aria-disabled="true"
                      title={collapsed ? `${item.label} (coming in the next build)` : 'Coming in the next build'}
                    >
                      <Icon3DOrBootstrap icon={item.icon} size={22} float={false} eager />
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
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
                    >
                      <Icon3DOrBootstrap icon={item.icon} size={22} float={false} eager />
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
            <p className={styles.fade}>
              Stuck in danger? Call <strong>1122</strong> or Motorway Police <strong>130</strong>.
            </p>
          </div>

          {/* Computers only (hidden on phones, where the sidebar is a drawer) */}
          {onToggleCollapse && (
            <button
              type="button"
              className={styles.collapseButton}
              onClick={onToggleCollapse}
              aria-expanded={!collapsed}
              aria-controls="dashboard-sidebar"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : undefined}
            >
              <i className="bi bi-chevron-double-left" aria-hidden="true" />
              <span className={styles.fade}>Collapse</span>
            </button>
          )}
        </div>
      </aside>
    </>
  )
}
