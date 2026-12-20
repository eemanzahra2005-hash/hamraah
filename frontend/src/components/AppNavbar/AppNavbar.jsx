// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, useLocation } from 'react-router-dom'
import { homeForRole } from '../../config/roles'
import { selectAuth } from '../../features/auth/authSlice'
import { BrandLogo } from '../BrandLogo/BrandLogo'
import { InstallAppButton } from '../InstallAppButton/InstallAppButton'
import { ProfileDropdown } from '../ProfileDropdown/ProfileDropdown'
import { ThemeToggle } from '../ThemeToggle/ThemeToggle'
import styles from './AppNavbar.module.scss'

// In-page links of the landing page (they scroll to the section's id)
const SECTIONS = [
  { href: '#services', label: 'Services' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#features', label: 'Features' },
]

// Top bar of the public pages. Navy glass that becomes more solid once the
// page is scrolled. On phones the links fold into a menu (React state, no
// Bootstrap JavaScript).
export function AppNavbar() {
  const { user, role } = useSelector(selectAuth)
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const location = useLocation()
  // Every link in the phone menu closes it (an event handler, not an effect)
  const closeMenu = () => setMenuOpen(false)

  // "scrolled" style after 12px; passive: the listener never blocks scrolling
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const onLanding = location.pathname === '/'

  return (
    <header className={`${styles.navbar} ${scrolled || menuOpen ? styles.scrolled : ''}`}>
      <nav className={`container ${styles.inner}`} aria-label="Main">
        {/* Logo + sidebar animations: on the landing page a dashed road line
            moves under the logo */}
        <BrandLogo tone="light" road={onLanding} />

        <button
          type="button"
          className={styles.burger}
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-controls="main-menu"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        >
          <i className={`bi ${menuOpen ? 'bi-x-lg' : 'bi-list'}`} aria-hidden="true" />
        </button>

        <div id="main-menu" className={`${styles.menu} ${menuOpen ? styles.open : ''}`}>
          <ul className={styles.links}>
            {SECTIONS.map((section) => (
              <li key={section.href}>
                {/* On other pages, go to the landing page first, then to the section */}
                <a className={styles.link} href={onLanding ? section.href : `/${section.href}`} onClick={closeMenu}>
                  {section.label}
                </a>
              </li>
            ))}
          </ul>

          <div className={styles.actions}>
            <ThemeToggle tone="light" />
            {/* Day 13: only visible when the browser can install the PWA */}
            <InstallAppButton tone="light" />
            {user ? (
              <>
                <Link to={homeForRole(role)} className="btn btn-primary btn-sm" onClick={closeMenu}>
                  <i className="bi bi-grid-1x2-fill me-1" aria-hidden="true" /> Dashboard
                </Link>
                <ProfileDropdown tone="light" />
              </>
            ) : (
              <>
                <Link to="/login" className={`btn btn-sm ${styles.ghost}`} onClick={closeMenu}>
                  Log in
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm" onClick={closeMenu}>
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>
    </header>
  )
}
