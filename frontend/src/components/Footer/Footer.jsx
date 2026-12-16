// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { BrandLogo } from '../BrandLogo/BrandLogo'
import styles from './Footer.module.scss'

// Project credit, shown on every page
export const CREDIT_LINE = 'Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C'

// Read once when the file loads: a component's render must be "pure"
// (same props -> same output), and new Date() differs on every call
const YEAR = new Date().getFullYear()

// variant="full": landing page (navy, with columns)
// variant="compact": dashboards and auth pages (one line)
export function Footer({ variant = 'full' }) {
  if (variant === 'compact') {
    return (
      <footer className={styles.compact}>
        <span>© {YEAR} Hamraah · AI Road Companion</span>
        <span className={styles.credit}>{CREDIT_LINE}</span>
      </footer>
    )
  }

  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.top}>
          <div className={styles.about}>
            <BrandLogo tone="light" />
            <p>
              Rescue · Prevent · Protect. On-demand fuel and roadside help across Islamabad and Rawalpindi, around the
              clock.
            </p>
          </div>

          <div className={styles.columns}>
            <div>
              <h2 className={styles.heading}>Services</h2>
              <ul>
                <li>Fuel delivery</li>
                <li>Tyre &amp; battery</li>
                <li>Mobile mechanic</li>
                <li>Towing</li>
              </ul>
            </div>
            <div>
              <h2 className={styles.heading}>Safety</h2>
              <ul>
                <li>SOS button</li>
                <li>Share-trip link</li>
                <li>OTP-verified providers</li>
                <li>Weather alerts</li>
              </ul>
            </div>
            <div>
              <h2 className={styles.heading}>Emergency</h2>
              <ul>
                <li>
                  <i className="bi bi-telephone-fill me-2" aria-hidden="true" />
                  Rescue 1122
                </li>
                <li>
                  <i className="bi bi-telephone-fill me-2" aria-hidden="true" />
                  Motorway Police 130
                </li>
                <li>
                  <i className="bi bi-telephone-fill me-2" aria-hidden="true" />
                  Police 15
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className={styles.bottom}>
          <span>© {YEAR} Hamraah. Built for the twin cities.</span>
          <span className={styles.credit}>{CREDIT_LINE}</span>
        </div>
      </div>
    </footer>
  )
}
