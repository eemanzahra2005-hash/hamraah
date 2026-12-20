// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors'
import { partnersApi } from '../../api/partnersApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { Reveal } from '../../components/Reveal/Reveal'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { StatCard } from '../../components/StatCard/StatCard'
import { StatusBadge } from '../../components/StatusBadge/StatusBadge'
import { VideoBackground } from '../../components/VideoBackground/VideoBackground'
import { WeatherAlerts } from '../../components/WeatherAlerts/WeatherAlerts'
import { isActiveStatus } from '../../config/requestStatus'
import { serviceStyle } from '../../config/services'
import { VIDEOS } from '../../config/videos'
import { usePartner } from '../../hooks/usePartner'
import { formatPKR, greeting, pktToday, shortId, timeAgo } from '../../utils/format'
import dashboard from '../dashboards/Dashboard.module.scss'
import styles from './Partner.module.scss'
import { typeInfo } from './partnerConfig'
import { PartnerBadge } from './PartnerStatus'

const LIVE_EVERY_MS = 30_000
// The newest jobs: the 5 "recent" ones and, among them, the running ones
// (a running job was booked minutes ago, so it is always among the newest)
const NEWEST = 20

// Team numbers from the providers list (no extra endpoint needed)
function teamNumbers(providers) {
  const online = providers.filter((p) => p.verificationStatus === 'APPROVED' && p.isOnline).length
  const reviews = providers.reduce((sum, p) => sum + (p.ratingCount || 0), 0)
  // Weighted by the number of reviews: a rider with 40 reviews counts more
  // than one with a single 5-star review
  const stars = providers.reduce((sum, p) => sum + Number(p.ratingAvg || 0) * (p.ratingCount || 0), 0)
  return { online, total: providers.length, reviews, rating: reviews > 0 ? stars / reviews : null }
}

// Day 11: /partner, the home of an approved pump or workshop.
// Built from three existing endpoints (no special "stats" route):
//   GET /partners/me/providers           -> online riders, team rating
//   GET /partners/me/requests?from=today -> jobs today (meta.total)
//   GET /partners/me/earnings?period=today
// The live part (team + running jobs) refreshes every 30 s while the tab
// is visible; "Refresh" reloads everything.
// UI animations: KPI cards and the two job panels fade up one after another
// (<Reveal stagger>); the KPI cards lift on hover (StatCard).
export default function DashboardPage() {
  const { business } = usePartner() // approved: PartnerApprovalGate checked it
  const [reload, setReload] = useState(0)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') setTick((value) => value + 1)
    }, LIVE_EVERY_MS)
    return () => clearInterval(timer)
  }, [])

  // ---------- Today's numbers (Refresh only) ----------
  // Saved WITH the key it belongs to: while the keys differ, it is loading
  const todayKey = String(reload)
  const [today, setToday] = useState({ key: null, jobs: null, earnings: null, error: null })
  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      partnersApi.requests({ from: pktToday(), limit: 1 }, controller.signal),
      partnersApi.earnings('today', controller.signal),
    ])
      .then(([jobs, earnings]) => setToday({ key: todayKey, jobs: jobs.meta.total, earnings, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) {
          setToday({ key: todayKey, jobs: null, earnings: null, error: getErrorMessage(error) })
        }
      })
    return () => controller.abort()
  }, [todayKey])

  // ---------- Live part: the team and the newest jobs (every 30 s) ----------
  const liveKey = `${reload}:${tick}`
  const [live, setLive] = useState({ key: null, providers: null, jobs: null, error: null })
  useEffect(() => {
    const controller = new AbortController()
    Promise.all([partnersApi.providers(controller.signal), partnersApi.requests({ limit: NEWEST }, controller.signal)])
      .then(([providers, jobs]) => setLive({ key: liveKey, providers, jobs: jobs.data, error: null }))
      .catch((error) => {
        if (controller.signal.aborted) return
        // A failed poll keeps the last good lists on screen
        setLive((current) =>
          current.providers
            ? { ...current, key: liveKey }
            : { key: liveKey, providers: null, jobs: null, error: getErrorMessage(error) },
        )
      })
    return () => controller.abort()
  }, [liveKey])

  const todayLoading = today.key !== todayKey
  const todayError = todayLoading ? null : today.error
  const liveError = live.key === liveKey ? live.error : null
  const liveLoading = !live.providers && !liveError
  const refreshing = todayLoading || live.key !== liveKey
  const team = live.providers ? teamNumbers(live.providers) : null
  const totals = today.earnings?.totals
  const isPump = business.type === 'PETROL_PUMP'
  const type = typeInfo(business.type)
  const running = (live.jobs ?? []).filter((job) => isActiveStatus(job.status))
  const recent = (live.jobs ?? []).slice(0, 5)
  const retry = () => setReload((value) => value + 1)

  return (
    <div className={dashboard.page}>
      <section className={dashboard.banner} aria-label="Business">
        {/* Video backgrounds: a fuel station at night */}
        <VideoBackground video={VIDEOS.partner} className={dashboard.bannerVideo} />
        <div className={dashboard.bannerText}>
          <h2>
            {greeting()}, {business.businessName}
          </h2>
          <p>Your team, its jobs and today&apos;s money at a glance. The live lists refresh every 30 seconds.</p>
          <p className={styles.bannerMeta}>
            <span>
              <i className={`bi ${type.icon} me-1`} aria-hidden="true" />
              {type.label} · {business.area}
            </span>
            <PartnerBadge status={business.verificationStatus} />
          </p>
        </div>
        <div className={dashboard.bannerActions}>
          {/* Logo + sidebar animations: the arrow itself turns while loading
              (.hm-spin), instead of being swapped for a spinner */}
          <button type="button" className="btn btn-glass" onClick={retry} disabled={refreshing} aria-busy={refreshing}>
            <i className={`bi bi-arrow-clockwise me-1 ${refreshing ? 'hm-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
          <Link to="/partner/jobs" className="btn btn-glass">
            <i className="bi bi-list-task me-1" aria-hidden="true" /> All jobs
          </Link>
        </div>
      </section>

      <WeatherAlerts point={{ lat: business.lat, lng: business.lng }} placeLabel={business.businessName} />

      {todayError && (
        <div className="alert alert-danger d-flex flex-wrap align-items-center gap-2 mb-0" role="alert">
          <i className="bi bi-wifi-off" aria-hidden="true" />
          <span className="flex-grow-1">Today&apos;s numbers could not be loaded: {todayError}</span>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      <Reveal className="row g-3" stagger>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="users"
            label="Active providers"
            value={team ? `${team.online} / ${team.total}` : '—'}
            hint="Approved and online / in your team"
            loading={liveLoading}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="check"
            label="Jobs today"
            value={today.jobs ?? '—'}
            hint="Booked today (Pakistan time)"
            tone="navy"
            loading={todayLoading}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="banknote"
            label="Team earnings today"
            value={totals ? formatPKR(totals.providersEarnings) : '—'}
            hint={
              totals
                ? isPump
                  ? `Fuel sales ${formatPKR(totals.fuelSales)}`
                  : `${totals.jobs} paid ${totals.jobs === 1 ? 'job' : 'jobs'}`
                : 'After Hamraah commission'
            }
            tone="success"
            loading={todayLoading}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="star"
            label="Team rating"
            value={team?.rating ? team.rating.toFixed(1) : '—'}
            hint={
              team ? (team.reviews > 0 ? `From ${team.reviews} reviews` : 'No reviews yet') : 'Average of your team'
            }
            tone="accent"
            loading={liveLoading}
          />
        </div>
      </Reveal>

      <Reveal className="row g-3" stagger>
        <div className="col-lg-6">
          <JobsPanel
            title="Running now"
            badge={<span className={styles.liveTag}>Live</span>}
            jobs={running}
            loading={liveLoading}
            error={liveError}
            onRetry={retry}
            empty={{
              icon: 'bi-broadcast',
              title: 'No running jobs',
              message: 'Jobs your riders and mechanics accept show here until they finish.',
            }}
          />
        </div>
        <div className="col-lg-6">
          <JobsPanel
            title="Recent jobs"
            badge={
              <Link to="/partner/jobs" className="small fw-semibold">
                See all
              </Link>
            }
            jobs={recent}
            loading={liveLoading}
            error={liveError}
            onRetry={retry}
            empty={{
              icon: 'bi-clipboard',
              title: 'No jobs yet',
              message: 'When one of your providers accepts a job, it appears here.',
            }}
          />
        </div>
      </Reveal>
    </div>
  )
}

// One panel with a list of jobs (running or recent); each row opens the job
function JobsPanel({ title, badge, jobs, loading, error, onRetry, empty }) {
  return (
    <section className={`card ${dashboard.panel}`} aria-label={title}>
      <div className={dashboard.panelHeader}>
        <h2>{title}</h2>
        {badge}
      </div>
      <div className={dashboard.panelBody}>
        {error ? (
          <EmptyState
            compact
            tone="danger"
            icon="bi-wifi-off"
            title="Could not load the jobs"
            message={error}
            action={
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={onRetry}>
                Try again
              </button>
            }
          />
        ) : loading ? (
          <div className="d-flex flex-column gap-3 py-2" aria-busy="true">
            {[0, 1, 2].map((row) => (
              <div key={row} className="d-flex align-items-center gap-2">
                <Skeleton width={40} height={40} radius={10} />
                <div className="flex-grow-1">
                  <Skeleton width="50%" height={14} className="mb-2" />
                  <Skeleton width="80%" height={12} />
                </div>
              </div>
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <EmptyState compact icon={empty.icon} title={empty.title} message={empty.message} />
        ) : (
          <ul className={dashboard.list}>
            {jobs.map((job) => (
              <li key={job.id} className="hm-card-hover hm-card-row">
                <span className="icon-tile">
                  <i className={`bi ${serviceStyle(job.service.code).icon}`} aria-hidden="true" />
                </span>
                <div className={dashboard.rowMain}>
                  <Link to={`/partner/jobs/${job.id}`} className={`${dashboard.rowTitle} stretched-link`}>
                    {job.service.name} <span className="text-muted-hm small">{shortId(job.id)}</span>
                  </Link>
                  <div className={dashboard.rowSub}>
                    <i className="bi bi-person-badge me-1" aria-hidden="true" />
                    {job.provider?.name ?? 'No provider yet'} · {job.vehicle.make} {job.vehicle.model}
                  </div>
                  <div className={dashboard.rowSub}>
                    <i className="bi bi-geo-alt me-1" aria-hidden="true" />
                    {job.address}
                  </div>
                </div>
                <div className="text-end">
                  <StatusBadge status={job.status} />
                  <div className={dashboard.rowSub}>{timeAgo(job.createdAt)}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
