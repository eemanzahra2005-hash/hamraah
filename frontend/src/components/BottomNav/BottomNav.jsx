// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { NavLink } from 'react-router-dom'
import { bottomNavItems } from '../../config/navigation'
import styles from './BottomNav.module.scss'

// Day 10: mobile-first navigation. On phones and tablets (where the sidebar
// is a hidden drawer) the most used pages sit in a bar at the bottom of the
// screen, under the thumb. The links are the role's sidebar items that have
// a `bottom` label (config/navigation.js), so both menus stay in sync.
// Hidden with CSS from 992 px up (the sidebar is always visible there).

export function BottomNav({ role }) {
  const items = bottomNavItems(role)
  if (items.length === 0) return null

  return (
    <nav className={styles.bar} aria-label="Quick navigation" data-bottom-nav>
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
        >
          <i className={`bi ${item.icon}`} aria-hidden="true" />
          <span>{item.bottom}</span>
        </NavLink>
      ))}
    </nav>
  )
}
