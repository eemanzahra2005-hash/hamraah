// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Link } from 'react-router-dom'
import { BrandLogo } from '../components/BrandLogo/BrandLogo'
import { Footer } from '../components/Footer/Footer'
import { ThemeToggle } from '../components/ThemeToggle/ThemeToggle'
import styles from './AuthLayout.module.scss'

const POINTS = [
  { icon: 'bi-lightning-charge-fill', text: 'Help dispatched in seconds to the nearest verified provider' },
  { icon: 'bi-geo-alt-fill', text: 'Live tracking with a share-trip link for your family' },
  { icon: 'bi-shield-check', text: 'OTP check before work starts, SOS button on every job' },
]

// Split screen for login and register: a navy glass panel with the brand
// on the left (hidden on phones), the form on the right.
// UI animations: the lights drift slowly, the 3 points fade up one after
// the other (.hm-stagger, already "is-visible" because the panel is always on
// screen) and the form slides in (AuthLayout.module.scss).
export function AuthLayout({ title, subtitle, children, wide = false }) {
  return (
    <div className={styles.page}>
      <aside className={styles.panel}>
        <span className={styles.blobBlue} aria-hidden="true" />
        <span className={styles.blobSky} aria-hidden="true" />
        <div className={styles.panelInner}>
          {/* Logo + sidebar animations: a dashed road line moves under the logo */}
          <BrandLogo tone="light" road />
          <div className={styles.glass}>
            <p className={styles.tagline}>Rescue · Prevent · Protect</p>
            <h2 className={styles.panelTitle}>Your companion on every road in the twin cities.</h2>
            <ul className={`${styles.points} hm-stagger is-visible`}>
              {POINTS.map((point) => (
                <li key={point.text}>
                  <i className={`bi ${point.icon}`} aria-hidden="true" />
                  {point.text}
                </li>
              ))}
            </ul>
          </div>
          <p className={styles.panelFoot}>Islamabad · Rawalpindi · 24/7</p>
        </div>
      </aside>

      <div className={styles.formSide}>
        <div className={styles.formTop}>
          <span className="d-lg-none">
            <BrandLogo road />
          </span>
          <Link to="/" className={styles.back}>
            <i className="bi bi-arrow-left" aria-hidden="true" /> Back to home
          </Link>
          <ThemeToggle />
        </div>

        <main className={`${styles.formWrap} ${wide ? styles.wide : ''}`} id="main-content">
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          {children}
        </main>

        <Footer variant="compact" />
      </div>
    </div>
  )
}
