// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { providerApi } from '../../api/providerApi'
import { SOCKET_EVENTS } from '../../api/socket'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { Stars } from '../../components/RatingInput/RatingInput'
import { Reveal } from '../../components/Reveal/Reveal'
import { SkeletonText } from '../../components/Skeleton/Skeleton'
import { StatCard } from '../../components/StatCard/StatCard'
import { StatusBadge } from '../../components/StatusBadge/StatusBadge'
import { VideoBackground } from '../../components/VideoBackground/VideoBackground'
import { WeatherAlerts } from '../../components/WeatherAlerts/WeatherAlerts'
import { STATUS_INFO } from '../../config/requestStatus'
import { serviceStyle } from '../../config/services'
import { VIDEOS } from '../../config/videos'
import { useProvider } from '../../hooks/useProvider'
import { useSocketEvent } from '../../hooks/useSocket'
import { askNotificationPermission, notificationPermission } from '../../utils/browserNotify'
import { formatPKR, timeAgo } from '../../utils/format'
import { CITY_CENTRES } from '../../utils/validators'
import dashboard from '../dashboards/Dashboard.module.scss'
import styles from './Provider.module.scss'

// What the GPS line under the switch says
function locationText(location) {
  if (location.paused) return { icon: 'bi-play-circle', text: 'Demo drive running: your GPS is paused.' }
  if (location.status === 'denied') return { icon: 'bi-geo-alt', text: location.error, warn: true }
  if (location.status === 'unsupported')
    return { icon: 'bi-geo-alt', text: 'This browser cannot share a location.', warn: true }
  if (location.sendError) return { icon: 'bi-exclamation-triangle', text: location.sendError, warn: true }
  if (location.status === 'error' && !location.position) return { icon: 'bi-geo-alt', text: location.error, warn: true }
  if (location.lastSentAt)
    return { icon: 'bi-broadcast', text: `Sharing your location (every 5 s) · sent ${timeAgo(location.lastSentAt)}` }
  return { icon: 'bi-crosshair', text: 'Finding your location…' }
}

// Day 10: /provider, the provider's home (approved providers only:
// ApprovalGate shows the status screen before that).
// - the big Online / Offline switch (PATCH /providers/me/availability)
// - today's numbers: jobs done, money earned, rating, acceptance rate
// - the job running now, or "waiting for offers"
// - the weather where the provider is, and the newest reviews
// While online, ProviderProvider sends the GPS position every 5 s.
// UI animations: KPI cards and panels fade up one after another
// (<Reveal stagger>); KPI and current-job cards lift on hover.
export default function DashboardPage() {
  const { profile, isOnline, toggling, setOnline, stats, activeJob, location } = useProvider()
  const [today, setToday] = useState(null) // GET /providers/me/earnings?period=today
  const [reviews, setReviews] = useState(null)
  const [version, setVersion] = useState(0)
  const [permission, setPermission] = useState(notificationPermission)

  // Today's money: on load, and after a payment or a finished job
  useEffect(() => {
    const controller = new AbortController()
    providerApi
      .earnings('today', controller.signal)
      .then(setToday)
      .catch(() => {})
    return () => controller.abort()
  }, [version, stats?.today?.completedJobs])

  useSocketEvent(SOCKET_EVENTS.PAYMENT_UPDATED, () => setVersion((value) => value + 1))

  // The 3 newest reviews (public route, my profile id)
  useEffect(() => {
    if (!profile?.id) return undefined
    const controller = new AbortController()
    providerApi
      .reviews(profile.id, { page: 1, limit: 3 }, controller.signal)
      .then(setReviews)
      .catch(() => setReviews({ data: [] }))
    return () => controller.abort()
  }, [profile?.id, stats?.ratingCount])

  const enableAlerts = async () => setPermission(await askNotificationPermission())

  // Weather: where I am, else my last saved point, else the city centre.
  // Rounded to ~1 km: a rider on the move does not need a new forecast
  // every 100 m (WeatherAlerts asks again whenever the point changes).
  const here =
    location.position ??
    (profile?.currentLat ? { lat: profile.currentLat, lng: profile.currentLng } : null) ??
    CITY_CENTRES.Islamabad
  const weatherPoint = { lat: Math.round(here.lat * 100) / 100, lng: Math.round(here.lng * 100) / 100 }
  const gpsLine = locationText(location)
  const offers = stats?.offers

  return (
    <div className={dashboard.page}>
      <section className={`${dashboard.banner} ${isOnline ? styles.bannerOnline : ''}`} aria-label="Availability">
        {/* Video backgrounds: a mechanic at work (roadside help); the overlay
            turns blue-green while online (.bannerOnline sets --hm-video-tint) */}
        <VideoBackground video={VIDEOS.provider} className={dashboard.bannerVideo} />
        <div className={dashboard.bannerText}>
          <h2>{isOnline ? 'You are online' : 'You are offline'}</h2>
          <p>
            {isOnline
              ? 'Job offers within 15 km pop up on this screen. You have 45 seconds to accept each one.'
              : 'Go online to receive job offers from drivers near you.'}
          </p>
          {isOnline && (
            <p className={`${styles.gpsLine} ${gpsLine.warn ? styles.gpsWarn : ''}`} role="status">
              <i className={`bi ${gpsLine.icon} me-1`} aria-hidden="true" />
              {gpsLine.text}
            </p>
          )}
        </div>
        <div className={dashboard.bannerActions}>
          {/* role="switch" + aria-checked: screen readers say "on" / "off" */}
          <button
            type="button"
            role="switch"
            aria-checked={isOnline}
            className={`${styles.onlineSwitch} ${isOnline ? styles.switchOn : ''}`}
            onClick={() => setOnline(!isOnline)}
            disabled={toggling}
          >
            <span className={styles.switchTrack} aria-hidden="true">
              <span className={styles.switchKnob}>
                {toggling ? (
                  <span className="spinner-border spinner-border-sm" />
                ) : (
                  <i className={`bi ${isOnline ? 'bi-broadcast' : 'bi-power'}`} aria-hidden="true" />
                )}
              </span>
            </span>
            <span className={styles.switchLabel}>{isOnline ? 'Online' : 'Offline'}</span>
          </button>
        </div>
      </section>

      {permission === 'default' && (
        <div className={`alert alert-info d-flex flex-wrap align-items-center gap-2 mb-0 ${styles.notifyAlert}`}>
          <i className="bi bi-bell-fill" aria-hidden="true" />
          <span className="flex-grow-1">Get a pop-up for new job offers even when Hamraah is in another tab.</span>
          <button type="button" className="btn btn-sm btn-primary" onClick={enableAlerts}>
            Enable alerts
          </button>
        </div>
      )}

      <WeatherAlerts point={weatherPoint} placeLabel={location.position ? 'your location' : 'your area'} />

      <Reveal className="row g-3" stagger>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="check"
            label="Jobs today"
            value={stats ? stats.today.completedJobs : '—'}
            hint="Completed since midnight"
            loading={!stats}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="banknote"
            tone="success"
            label="Earned today"
            value={today ? formatPKR(today.totals.netEarnings) : '—'}
            hint="After the commission"
            loading={!today}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="star"
            tone="warning"
            label="Rating"
            value={stats ? (stats.ratingCount ? stats.ratingAvg.toFixed(1) : 'New') : '—'}
            hint={stats ? `${stats.ratingCount} reviews` : ''}
            loading={!stats}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="thumbs-up"
            tone="accent"
            label="Acceptance rate"
            value={offers?.acceptanceRate === null || !offers ? '—' : `${offers.acceptanceRate}%`}
            hint={
              offers
                ? `${offers.accepted} of ${offers.accepted + offers.rejected + offers.expired} offers · 30 days`
                : ''
            }
            loading={!stats}
          />
        </div>
      </Reveal>

      <Reveal className="row g-3" stagger>
        <div className="col-lg-7">
          <CurrentJob activeJob={activeJob} isOnline={isOnline} loading={!stats} />
        </div>
        <div className="col-lg-5">
          <section className={`card ${dashboard.panel}`} aria-label="Recent reviews">
            <div className={dashboard.panelHeader}>
              <h2>Recent reviews</h2>
              <Link to="/provider/reviews" className="small fw-semibold">
                All reviews
              </Link>
            </div>
            {!reviews ? (
              <div className={dashboard.panelBody}>
                <SkeletonText lines={4} />
              </div>
            ) : reviews.data.length === 0 ? (
              <EmptyState
                compact
                icon="bi-chat-square-heart"
                title="No reviews yet"
                message="Customers rate you after a paid job. Great service shows up here."
              />
            ) : (
              <ul className={styles.reviewList}>
                {reviews.data.map((review) => (
                  <li key={review.id}>
                    <div className="d-flex align-items-center justify-content-between gap-2">
                      <strong>{review.customerName}</strong>
                      <Stars value={review.rating} />
                    </div>
                    <p className="mb-0 small">{review.comment || 'No comment.'}</p>
                    <span className="small text-muted-hm">{timeAgo(review.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </Reveal>
    </div>
  )
}

// The job running now, or what happens next
function CurrentJob({ activeJob, isOnline, loading }) {
  if (loading) {
    return (
      <section className={`card ${dashboard.panel} p-4`}>
        <SkeletonText lines={4} />
      </section>
    )
  }
  if (activeJob) {
    const style = serviceStyle(activeJob.service.code)
    return (
      <section
        className={`card hm-card-hover ${dashboard.activeCard} ${styles.currentJob}`}
        aria-label="Current job"
        aria-live="polite"
      >
        <span className={`hm-card-icon ${dashboard.activeIcon}`} aria-hidden="true">
          <i className={`bi ${style.icon}`} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-grow-1">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <strong>{activeJob.service.name}</strong>
            <StatusBadge status={activeJob.status} />
          </div>
          <div className="small text-muted-hm text-truncate">
            <i className="bi bi-geo-alt me-1" aria-hidden="true" />
            {activeJob.address}
          </div>
          <div className="small">{STATUS_INFO[activeJob.status]?.label}</div>
        </div>
        <Link to={`/provider/jobs/${activeJob.id}`} className="btn btn-primary">
          Open job <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
        </Link>
      </section>
    )
  }
  return (
    <section className={`card ${dashboard.panel}`} aria-label="Current job">
      <div className={dashboard.panelHeader}>
        <h2>Current job</h2>
      </div>
      {isOnline ? (
        <div className={styles.waiting} role="status">
          <span className={styles.radar} aria-hidden="true">
            <i className="bi bi-broadcast" aria-hidden="true" />
          </span>
          <div>
            <strong>Waiting for job offers…</strong>
            <p className="small text-muted-hm mb-0">
              Keep this tab open. When a driver near you books, the offer pops up with the price and the distance.
            </p>
          </div>
        </div>
      ) : (
        <EmptyState
          compact
          icon="bi-power"
          title="No job running"
          message="Switch to Online above to start receiving offers."
        />
      )}
    </section>
  )
}
