// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/adminApi'
import { SOCKET_EVENTS } from '../../api/socket'
import { BarChart, BarList } from '../../components/BarChart/BarChart'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { Reveal } from '../../components/Reveal/Reveal'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { StatCard } from '../../components/StatCard/StatCard'
import { StatusBadge } from '../../components/StatusBadge/StatusBadge'
import { VideoBackground } from '../../components/VideoBackground/VideoBackground'
import { serviceStyle } from '../../config/services'
import { VIDEOS } from '../../config/videos'
import { useKeyedFetch } from '../../hooks/useKeyedFetch'
import { useSocket, useSocketEvent } from '../../hooks/useSocket'
import { useToast } from '../../hooks/useToast'
import { formatNumber, formatPKR, pktDayLabel, plural, shortId } from '../../utils/format'
import shared from '../customer/Customer.module.scss'
import dash from '../dashboards/Dashboard.module.scss'
import styles from './Admin.module.scss'
import { VEHICLE_ICON } from './adminConfig'

// Leaflet is only downloaded when the dashboard is opened (React.lazy)
const OverviewMap = lazy(() => import('../../components/OverviewMap/OverviewMap'))

const POLL_MS = 30_000 // fallback if a socket event was missed
// Day 11: /admin, the admin home.
// Three calls, side by side: GET /admin/stats (accounts, approvals, revenue),
// GET /admin/dashboard (activity: active requests, 7-day chart, service mix,
// top providers) and GET /admin/requests/live (the map). Open SOS alerts
// come from GET /admin/sos?status=OPEN.
// LIVE: the backend sends "request:status" to the admins room (Day 11) and
// "sos:new" / "sos:resolved" (Day 6); the page also JOINS the room of every
// running job, so "provider:location" moves the providers on the map.
// UI animations: KPI cards, charts and the map fade up one after another
// (<Reveal stagger>); KPI cards and the open-request rows react on hover.
export default function DashboardPage() {
  const toast = useToast()
  const { socket, connected } = useSocket()
  // UI round "professional tables": the fetchers pass `options` on, so the
  // live updates and the 30 s poll below can refresh SILENTLY (no top
  // progress bar every 30 s); the first load still shows it
  const stats = useKeyedFetch('stats', (signal, options) => adminApi.stats(signal, options))
  const dashboard = useKeyedFetch('dashboard', (signal, options) => adminApi.dashboard(signal, options))
  const live = useKeyedFetch('live', (signal, options) => adminApi.liveRequests(signal, options))
  const sos = useKeyedFetch('sos', (signal, options) => adminApi.sos({ status: 'OPEN', limit: 20 }, signal, options))
  const [positions, setPositions] = useState({}) // requestId -> { lat, lng } from the socket
  const [selectedId, setSelectedId] = useState(null)

  // The data on screen: the newest answer, or the previous one while a
  // reload is running (no flicker on every live event)
  const statsData = stats.data ?? stats.previous
  const dashData = dashboard.data ?? dashboard.previous
  const liveData = useMemo(() => live.data ?? live.previous ?? [], [live.data, live.previous])
  const openSos = useMemo(() => (sos.data ?? sos.previous)?.data ?? [], [sos.data, sos.previous])

  const { refresh: reloadStats } = stats
  const { refresh: reloadDashboard } = dashboard
  const { refresh: reloadLive } = live
  const { refresh: reloadSos } = sos
  const reloadAll = useCallback(() => {
    reloadStats()
    reloadDashboard()
    reloadLive()
    reloadSos()
  }, [reloadStats, reloadDashboard, reloadLive, reloadSos])

  // Live events come in bursts (accepted -> on the way...): wait 800 ms and
  // reload ONCE for the whole burst (a small debounce with a timer ref)
  const timer = useRef(null)
  const scheduleReload = useCallback(() => {
    if (timer.current) return
    timer.current = setTimeout(() => {
      timer.current = null
      reloadDashboard()
      reloadLive()
    }, 800)
  }, [reloadDashboard, reloadLive])
  useEffect(() => () => clearTimeout(timer.current), [])

  useSocketEvent(SOCKET_EVENTS.REQUEST_STATUS, scheduleReload)
  useSocketEvent(SOCKET_EVENTS.PROVIDER_LOCATION, (event) => {
    if (event?.requestId && typeof event.lat === 'number') {
      setPositions((old) => ({ ...old, [event.requestId]: { lat: event.lat, lng: event.lng } }))
    }
  })
  useSocketEvent(SOCKET_EVENTS.SOS_NEW, (alert) => {
    toast.error(`SOS from ${alert?.customer?.name ?? 'a customer'}. Open the SOS centre.`)
    reloadSos()
    reloadDashboard()
  })
  useSocketEvent(SOCKET_EVENTS.SOS_RESOLVED, () => {
    reloadSos()
    reloadDashboard()
  })

  // Fallback polling: every 30 s while the tab is visible
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') reloadAll()
    }, POLL_MS)
    return () => clearInterval(id)
  }, [reloadAll])

  // Follow every running job's room (request:join), so the provider markers
  // move live. Re-joins after a reconnect (a new socket has no rooms) and
  // LEAVES the rooms when the jobs change or the page closes (no leaks).
  const jobIds = liveData
    .filter((row) => row.provider)
    .map((row) => row.id)
    .sort()
    .join(',')
  useEffect(() => {
    if (!socket || !connected || !jobIds) return undefined
    const ids = jobIds.split(',')
    ids.forEach((requestId) => socket.emit(SOCKET_EVENTS.REQUEST_JOIN, { requestId }))
    return () => ids.forEach((requestId) => socket.emit(SOCKET_EVENTS.REQUEST_LEAVE, { requestId }))
  }, [socket, connected, jobIds])

  // The markers: each request's customer point, its provider's live point,
  // and every OPEN SOS. Positions from the socket win over the fetched ones.
  const markers = useMemo(() => {
    const list = []
    for (const row of liveData) {
      const kind = row.status === 'SEARCHING' ? (row.noProviderAvailable ? 'stuck' : 'searching') : 'request'
      list.push({
        id: row.id,
        lat: row.lat,
        lng: row.lng,
        kind,
        icon: serviceStyle(row.service.code).icon,
        label: `${row.service.name} · ${row.customer.name} · ${row.status.replaceAll('_', ' ').toLowerCase()}`,
      })
      const at = positions[row.id] ?? row.provider?.location
      if (row.provider && at) {
        list.push({
          id: `p-${row.id}`,
          lat: at.lat,
          lng: at.lng,
          kind: 'provider',
          icon: VEHICLE_ICON[row.provider.vehicleType] ?? 'bi-person-fill',
          label: `${row.provider.name} (provider of ${shortId(row.id)})`,
        })
      }
    }
    for (const alert of openSos) {
      list.push({
        id: `sos-${alert.id}`,
        lat: alert.lat,
        lng: alert.lng,
        kind: 'sos',
        icon: 'bi-sign-stop-fill',
        label: `SOS · ${alert.customer.name}`,
      })
    }
    return list
  }, [liveData, positions, openSos])

  const firstError = stats.error ?? dashboard.error
  if (firstError && !statsData && !dashData) {
    return (
      <div className="card">
        <EmptyState
          tone="danger"
          icon="bi-cloud-slash"
          title="The dashboard could not be loaded"
          message={firstError}
          action={
            <button type="button" className="btn btn-primary" onClick={reloadAll}>
              <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" /> Try again
            </button>
          }
        />
      </div>
    )
  }

  const loadingStats = !statsData
  const loadingDash = !dashData
  const requests = dashData?.requests
  const revenue = statsData?.revenue
  const days = (dashData?.last7Days ?? []).map((day) => ({
    ...day,
    open: Math.max(0, day.total - day.completed - day.cancelled),
  }))
  const refreshing = stats.loading || dashboard.loading || live.loading

  return (
    <div className={dash.page}>
      <section className={dash.banner} aria-label="Platform status">
        {/* Video backgrounds: night highway light trails behind the banner */}
        <VideoBackground video={VIDEOS.admin} className={dash.bannerVideo} />
        <div className={dash.bannerText}>
          <h2>Platform overview</h2>
          <p>Live requests, approvals, money and SOS alerts of Hamraah in one place.</p>
        </div>
        <div className={dash.bannerActions}>
          {/* Logo + sidebar animations: while connected, a green ring keeps
              growing out of the dot (.liveDotOn::after, hm-ping) */}
          <span className="small d-inline-flex align-items-center gap-2 me-2" aria-live="polite">
            <span className={`${styles.liveDot} ${connected ? styles.liveDotOn : ''}`} aria-hidden="true" />
            {connected ? 'Live' : 'Reconnecting…'}
          </span>
          {/* Logo + sidebar animations: the arrow itself turns while loading
              (.hm-spin), instead of being swapped for a spinner */}
          <button
            type="button"
            className="btn btn-glass"
            onClick={reloadAll}
            disabled={refreshing}
            aria-busy={refreshing}
          >
            <i className={`bi bi-arrow-clockwise me-1 ${refreshing ? 'hm-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </section>

      {/* ---------- KPI cards ---------- */}
      <Reveal className="row g-3" stagger>
        <Kpi to="/admin/users">
          <StatCard
            icon="users"
            label="Users"
            value={formatNumber(statsData?.totalUsers)}
            hint={`${plural(statsData?.usersByRole?.CUSTOMER, 'customer', 'customers')} · ${plural(statsData?.usersByRole?.PROVIDER, 'provider', 'providers')}`}
            loading={loadingStats}
          />
        </Kpi>
        <Kpi to="/admin/requests?status=SEARCHING">
          <StatCard
            icon="live"
            label="Active requests"
            tone="accent"
            value={formatNumber(requests?.active)}
            hint={
              requests
                ? `${requests.searching} searching · ${requests.inJob} in a job${
                    requests.noProviderAvailable ? ` · ${requests.noProviderAvailable} stuck` : ''
                  }`
                : ''
            }
            loading={loadingDash}
          />
        </Kpi>
        <Kpi to="/admin/requests?status=COMPLETED">
          <StatCard
            icon="check"
            label="Completed today"
            tone="success"
            value={formatNumber(requests?.completedToday)}
            hint={requests ? `${requests.cancelledToday} cancelled today` : ''}
            loading={loadingDash}
          />
        </Kpi>
        <Kpi to="/admin/sos">
          <StatCard
            icon="sos"
            label="Open SOS"
            tone={dashData?.openSos > 0 ? 'danger' : 'navy'}
            value={formatNumber(dashData?.openSos)}
            hint={dashData?.openSos > 0 ? 'Needs attention now' : 'No open alerts'}
            loading={loadingDash}
          />
        </Kpi>
        <Kpi>
          <StatCard
            icon="chart-up"
            label="Revenue (30 days)"
            tone="primary"
            value={formatPKR(revenue?.last30Days?.grossVolume)}
            hint={`Today ${formatPKR(dashData?.revenueToday?.grossVolume)} · ${plural(revenue?.last30Days?.paidJobs, 'paid job', 'paid jobs')}`}
            loading={loadingStats || loadingDash}
          />
        </Kpi>
        <Kpi to="/admin/pricing">
          <StatCard
            icon="money-wings"
            label="Commission (30 days)"
            tone="success"
            value={formatPKR(revenue?.last30Days?.platformRevenue)}
            hint={`${revenue?.commissionPercent ?? '—'}% of service fees · today ${formatPKR(dashData?.revenueToday?.platformRevenue)}`}
            loading={loadingStats || loadingDash}
          />
        </Kpi>
        <Kpi to="/admin/approvals">
          <StatCard
            icon="id-card"
            label="Pending approvals"
            tone="warning"
            value={formatNumber(statsData?.pendingApprovals?.total)}
            hint={`${plural(statsData?.pendingApprovals?.partners, 'business', 'businesses')} · ${plural(statsData?.pendingApprovals?.providers, 'provider', 'providers')}`}
            loading={loadingStats}
          />
        </Kpi>
        <Kpi to="/admin/users?role=PROVIDER">
          <StatCard
            icon="mechanic"
            label="Providers online"
            tone="navy"
            value={formatNumber(statsData?.providersOnline)}
            hint={`${formatNumber(statsData?.flaggedProviders)} flagged · ${formatNumber(statsData?.fuelReceipts?.UNREADABLE)} receipts to check`}
            loading={loadingStats}
          />
        </Kpi>
      </Reveal>

      {/* ---------- Charts ---------- */}
      <Reveal className="row g-3" stagger>
        <div className="col-xl-6">
          <Panel title="Requests per day" icon="bi-bar-chart-fill" note="Last 7 days, by booking date">
            {loadingDash ? (
              <Skeleton height={220} />
            ) : (
              <BarChart
                data={days}
                series={[
                  { key: 'completed', label: 'Completed', tone: 'success' },
                  { key: 'open', label: 'Still open', tone: 'primary' },
                  { key: 'cancelled', label: 'Cancelled', tone: 'slate' },
                ]}
                labelOf={(day) => pktDayLabel(day.date)}
                titleOf={(day) => pktDayLabel(day.date, { weekday: 'long', day: 'numeric', month: 'long' })}
                detailOf={(day) => `(${day.total} booked)`}
                formatValue={formatNumber}
                emptyText="No requests in the last 7 days."
              />
            )}
          </Panel>
        </div>
        <div className="col-md-6 col-xl-3">
          <Panel title="Service mix" icon="bi-pie-chart-fill" note="Bookings, last 30 days">
            {loadingDash ? (
              <SkeletonText lines={5} />
            ) : dashData.serviceMix.length === 0 ? (
              <p className="small text-muted-hm mb-0">No bookings in the last 30 days.</p>
            ) : (
              <BarList
                items={dashData.serviceMix}
                valueOf={(row) => row.count}
                labelOf={(row) => row.name}
                iconOf={(row) => serviceStyle(row.code).icon3d} // a 3D service icon
                formatValue={formatNumber}
              />
            )}
          </Panel>
        </div>
        <div className="col-md-6 col-xl-3">
          <Panel
            title="Top providers"
            icon="bi-trophy-fill"
            note="Completed jobs, 30 days"
            action={
              <Link to="/admin/leaderboard" className="small fw-semibold">
                Leaderboard
              </Link>
            }
          >
            {loadingDash ? (
              <SkeletonText lines={5} />
            ) : dashData.topProviders.length === 0 ? (
              <p className="small text-muted-hm mb-0">No completed jobs in the last 30 days.</p>
            ) : (
              <BarList
                items={dashData.topProviders}
                valueOf={(row) => row.completedJobs}
                labelOf={(row) => `${row.name} · ${row.ratingAvg.toFixed(1)}★${row.isFlagged ? ' (flagged)' : ''}`}
                formatValue={(value) => plural(value, 'job', 'jobs')}
                tone="navy"
              />
            )}
          </Panel>
        </div>
      </Reveal>

      {/* ---------- Live map ---------- */}
      <Reveal className="row g-3" stagger>
        <div className="col-xl-8">
          <Panel
            title="Live map"
            icon="bi-geo-alt-fill"
            note={`${plural(liveData.length, 'open request', 'open requests')} · ${plural(openSos.length, 'open SOS', 'open SOS')}`}
          >
            {live.error && !live.previous ? (
              <EmptyState
                compact
                tone="danger"
                icon="bi-map"
                title="The live map could not be loaded"
                message={live.error}
              />
            ) : (
              <>
                <Suspense fallback={<Skeleton height={380} />}>
                  {!live.data && !live.previous ? (
                    <Skeleton height={380} />
                  ) : (
                    <OverviewMap
                      markers={markers}
                      selectedId={selectedId}
                      onSelect={(id) => setSelectedId(id.replace(/^p-/, ''))}
                      fitKey={liveData.length > 0 || openSos.length > 0 ? 'data' : 'empty'}
                      label="Live map of open requests, providers and SOS alerts"
                    />
                  )}
                </Suspense>
                <div className={styles.mapLegend} aria-hidden="true">
                  <span>
                    <i style={{ background: '#2563eb' }} /> In a job
                  </span>
                  <span>
                    <i style={{ background: '#0ea5e9' }} /> Searching
                  </span>
                  <span>
                    <i style={{ background: '#17345c' }} /> Provider (live)
                  </span>
                  <span>
                    <i style={{ background: '#dc2626' }} /> SOS / no provider found
                  </span>
                </div>
              </>
            )}
          </Panel>
        </div>
        <div className="col-xl-4">
          <section className={`card ${shared.section}`} aria-label="Open requests">
            <div className={shared.sectionHeader}>
              <h3>Open requests</h3>
              <Link to="/admin/requests" className="small fw-semibold">
                All requests
              </Link>
            </div>
            {!live.data && !live.previous ? (
              <div className={shared.sectionBody}>
                <SkeletonText lines={6} />
              </div>
            ) : liveData.length === 0 ? (
              <EmptyState
                compact
                icon="bi-cup-hot"
                title="No open requests"
                message="New bookings appear here and on the map as they come in."
              />
            ) : (
              <div style={{ maxHeight: 430, overflowY: 'auto' }}>
                {liveData.map((row) => (
                  <div
                    key={row.id}
                    className={`hm-card-hover hm-card-row ${styles.listButton} ${selectedId === row.id ? styles.listButtonActive : ''}`}
                  >
                    <button
                      type="button"
                      className="btn btn-link p-0 text-reset text-decoration-none d-flex align-items-center gap-3 flex-grow-1 text-start min-w-0"
                      onClick={() => setSelectedId(row.id)}
                      aria-pressed={selectedId === row.id}
                    >
                      <span className="icon-tile">
                        <i className={`bi ${serviceStyle(row.service.code).icon}`} aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="d-block fw-semibold text-truncate">
                          {row.service.name} · {row.customer.name}
                        </span>
                        <span className="d-block small text-muted-hm text-truncate">
                          {row.provider ? row.provider.name : 'No provider yet'} · waiting {row.waitingMinutes} min
                        </span>
                      </span>
                    </button>
                    <span className="d-flex flex-column align-items-end gap-1">
                      <StatusBadge status={row.status} />
                      <Link to={`/admin/requests/${row.id}`} className="small fw-semibold">
                        Open
                      </Link>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </Reveal>
    </div>
  )
}

// A KPI column; a card that leads somewhere is a link (keyboard friendly)
function Kpi({ to, children }) {
  return (
    <div className="col-sm-6 col-xl-3">
      {to ? (
        <Link to={to} className="d-block h-100 text-reset text-decoration-none">
          {children}
        </Link>
      ) : (
        children
      )}
    </div>
  )
}

// A titled card (same look as the other portals' sections)
function Panel({ title, icon, note, action, children }) {
  return (
    <section className={`card ${shared.section}`} aria-label={title}>
      <div className={shared.sectionHeader}>
        <h3>
          <i className={`bi ${icon} me-2 text-primary`} aria-hidden="true" />
          {title}
          {note && <span className="d-block small fw-normal text-muted-hm mt-1">{note}</span>}
        </h3>
        {action}
      </div>
      <div className={shared.sectionBody}>{children}</div>
    </section>
  )
}
