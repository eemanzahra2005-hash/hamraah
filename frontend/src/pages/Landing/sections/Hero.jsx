// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { CountUp } from '../../../components/CountUp/CountUp'
import { VideoBackground } from '../../../components/VideoBackground/VideoBackground'
import { homeForRole } from '../../../config/roles'
import { VIDEOS } from '../../../config/videos'
import { selectAuth } from '../../../features/auth/authSlice'
import { useTilt } from '../../../hooks/useTilt'
import { DemoVideoModal } from './DemoVideoModal'
import styles from './Hero.module.scss'

// Facts that come from the backend's real rules (dispatch and quote services).
// UI animations: the number counts up from 0 (<CountUp>), the suffix stays.
const FACTS = [
  { count: 15, suffix: ' km', label: 'search radius for the nearest provider' },
  { count: 45, suffix: ' s', label: 'per offer, then the next provider is asked' },
  { count: 24, suffix: '/7', label: 'in Islamabad and Rawalpindi' },
]

// The live-request steps drawn in the glass card (an illustration)
const STEPS = [
  { label: 'Requested', done: true },
  { label: 'Accepted', done: true },
  { label: 'On the way', active: true },
  { label: 'Arrived' },
]

// Hero: navy background with blurred colour lights and a grid pattern,
// headline on the left, a glass "live request" card on the right.
// UI animations (all pure CSS, Hero.module.scss):
// - the colour lights drift slowly = a gradient background that moves
// - soft shapes float up and down
// - the text fades up line by line when the page opens
// - the three numbers count up (<CountUp>)
// Video backgrounds:
// - behind everything a night drone shot of city roads with light trails
//   (<VideoBackground>: poster first, the video fades in after the page has
//   loaded) under a navy overlay that is darkest behind the text
// - the faint grid stays on top of the video (::before, z-index 1)
// - the glass card tilts in 3D with the mouse (useTilt), the two chips float
//   and shift a little with it, and on scroll the video and the card move
//   at different speeds (parallax, pure CSS scroll-driven animation)
// - "How it works" opens a dialog with a demo video (<DemoVideoModal>)
export function Hero() {
  const { user, role } = useSelector(selectAuth)
  const tiltRef = useTilt()
  const [demoOpen, setDemoOpen] = useState(false)

  // The same button for guests and signed-in users
  const demoButton = (
    <button type="button" className="btn btn-glass btn-lg" onClick={() => setDemoOpen(true)}>
      <i className="bi bi-play-circle me-1" aria-hidden="true" /> How it works
    </button>
  )

  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      {/* priority: the poster is this page's Largest Contentful Paint */}
      <VideoBackground video={VIDEOS.hero} tone="hero" priority className={styles.video} />
      <span className={`${styles.light} ${styles.lightBlue}`} aria-hidden="true" />
      <span className={`${styles.light} ${styles.lightSky}`} aria-hidden="true" />
      <span className={`${styles.light} ${styles.lightRoyal}`} aria-hidden="true" />
      {/* Floating soft shapes (decoration only, hidden from screen readers) */}
      <span className={`${styles.shape} ${styles.shapeRing}`} aria-hidden="true" />
      <span className={`${styles.shape} ${styles.shapeSquare}`} aria-hidden="true" />
      <span className={`${styles.shape} ${styles.shapeDot}`} aria-hidden="true" />
      <span className={`${styles.shape} ${styles.shapePill}`} aria-hidden="true" />

      <div className={`container ${styles.inner}`}>
        {/* Day 13: a small gutter on phones. A row's negative margin is half the
            gutter; g-4/g-5 (2-3 rem here) is wider than the container's padding and
            made the page scroll sideways at 360 px. */}
        <div className="row align-items-center g-3 g-lg-5">
          {/* ---------- Text ---------- */}
          <div className="col-lg-6">
            <span className={styles.chip}>
              <span className={styles.pulse} aria-hidden="true" />
              Roadside help · Islamabad &amp; Rawalpindi
            </span>

            <h1 id="hero-title" className={styles.title}>
              Hamraah – <span className="text-gradient">AI Road Companion</span>
            </h1>
            <p className={styles.tagline}>
              <span>Rescue</span>
              <span>Prevent</span>
              <span>Protect</span>
            </p>
            <p className={styles.lead}>
              Fuel, tyre, battery, mechanic or tow truck — at your location in minutes. Live tracking for your family,
              voice booking in Urdu or English, and fog and smog alerts before you set off.
            </p>

            <div className={styles.ctas}>
              {user ? (
                <Link to={homeForRole(role)} className="btn btn-primary btn-lg">
                  Open my dashboard <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
                </Link>
              ) : (
                <Link to="/register" className="btn btn-primary btn-lg">
                  Get help now <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
                </Link>
              )}
              {demoButton}
            </div>

            <dl className={styles.facts}>
              {FACTS.map((fact) => (
                <div key={fact.label} className={styles.fact}>
                  <dt>
                    <CountUp end={fact.count} suffix={fact.suffix} />
                  </dt>
                  <dd>{fact.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* ---------- Glass card (illustration of a live request) ---------- */}
          <div className="col-lg-6">
            {/* ref: useTilt listens on the whole visual (a bigger target than
                the card) and writes --tilt-x / --tilt-y for the CSS */}
            <div ref={tiltRef} className={styles.visual} aria-hidden="true">
              <div className={styles.glassCard}>
                <div className={styles.cardHead}>
                  <span className={styles.serviceIcon}>
                    <i className="bi bi-fuel-pump-fill" aria-hidden="true" />
                  </span>
                  <div className="flex-grow-1">
                    <div className={styles.cardTitle}>Fuel delivery</div>
                    <div className={styles.cardSub}>5 litres · Petrol · F-7 Markaz</div>
                  </div>
                  <span className={styles.statusPill}>On the way</span>
                </div>

                <div className={styles.provider}>
                  <span className={styles.avatar}>UG</span>
                  <div className="flex-grow-1">
                    <div className={styles.providerName}>
                      Usman G. <i className="bi bi-patch-check-fill" aria-hidden="true" />
                    </div>
                    <div className={styles.cardSub}>
                      <i className="bi bi-star-fill" aria-hidden="true" /> 4.8 · Motorbike
                    </div>
                  </div>
                  <div className={styles.eta}>
                    <strong>9</strong>
                    <span>min</span>
                  </div>
                </div>

                <ol className={styles.steps}>
                  {STEPS.map((step) => (
                    <li
                      key={step.label}
                      className={`${step.done ? styles.done : ''} ${step.active ? styles.active : ''}`}
                    >
                      {step.label}
                    </li>
                  ))}
                </ol>

                <div className={styles.cardFoot}>
                  <span>
                    <i className="bi bi-shield-lock-fill" aria-hidden="true" /> OTP <strong>4821</strong>
                  </span>
                  <span>
                    <i className="bi bi-share-fill" aria-hidden="true" /> Trip shared with Abbu
                  </span>
                </div>
              </div>

              <div className={`${styles.floating} ${styles.weather}`}>
                <i className={`bi bi-cloud-fog2-fill ${styles.fogIcon}`} aria-hidden="true" />
                <div>
                  <strong>Fog on M-2</strong>
                  <span>Visibility 200 m · drive slow</span>
                </div>
              </div>

              <div className={`${styles.floating} ${styles.voice}`}>
                <i className="bi bi-mic-fill" aria-hidden="true" />
                <span>“Petrol khatam ho gaya hai”</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <DemoVideoModal show={demoOpen} onClose={() => setDemoOpen(false)} />
    </section>
  )
}
