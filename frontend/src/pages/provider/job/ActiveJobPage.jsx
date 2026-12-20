// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage } from '../../../api/errors'
import { paymentsApi } from '../../../api/paymentsApi'
import { requestsApi } from '../../../api/requestsApi'
import { SOCKET_EVENTS } from '../../../api/socket'
import { EmptyState } from '../../../components/EmptyState/EmptyState'
import { LiveTracking } from '../../../components/LiveTracking/LiveTracking'
import { LoadingButton } from '../../../components/LoadingButton/LoadingButton'
import { PageHeader } from '../../../components/PageHeader/PageHeader'
import { PriceBreakdown } from '../../../components/PriceBreakdown/PriceBreakdown'
import { Reveal } from '../../../components/Reveal/Reveal'
import { Skeleton, SkeletonText } from '../../../components/Skeleton/Skeleton'
import { StatusBadge } from '../../../components/StatusBadge/StatusBadge'
import { StatusTimeline } from '../../../components/StatusTimeline/StatusTimeline'
import { describeDetails } from '../../../config/booking'
import { DRIVING_STATUSES, TRACKING_STATUSES, isActiveStatus } from '../../../config/requestStatus'
import { useProvider } from '../../../hooks/useProvider'
import { useRequestTracking } from '../../../hooks/useRequestTracking'
import { useSocket, useSocketEvent } from '../../../hooks/useSocket'
import { useToast } from '../../../hooks/useToast'
import { formatPKR, shortId, timeAgo } from '../../../utils/format'
import { downloadInvoice } from '../../../utils/invoice'
import { DemoSimulation } from '../../customer/request/DemoSimulation'
import { Panel, ReceiptCheckCard, RequestFacts } from '../../customer/request/RequestCards'
import shared from '../../customer/Customer.module.scss'
import page from '../../customer/request/Request.module.scss'
import styles from '../Provider.module.scss'
import { JobActions, JobSteps } from './JobActions'
import { JobPayment } from './JobPayment'
import { JOB_INFO, directionsUrl } from './jobSteps'

const POLL_OFFLINE_MS = 15_000 // socket down: ask the server every 15 s
const POLL_RECEIPT_MS = 30_000 // the OCR result has no live event

// /provider/jobs/:id: ONE job, for the rider, from "accepted" to "paid".
// Also the "job details" page of the jobs history (finished jobs only show
// the timeline, the price, the payment and the invoice).
// Data: GET /api/requests/:id, /history and GET /api/payments/requests/:id.
// Live: the page joins the request's Socket.io room; "request:status" and
// "payment:updated" reload it (e.g. the customer pays or cancels). If the
// socket is down it polls every 15 s instead.
// Map: the SAME Day 9 parts as the customer's page (useRequestTracking +
// LiveTracking), told to speak to the rider (viewer="PROVIDER").
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export default function ActiveJobPage() {
  const { id } = useParams()
  const toast = useToast()
  const { socket, connected } = useSocket()
  const { profile, isOnline, toggling, setOnline, location, setLocationPaused, refreshStats } = useProvider()

  // Saved WITH the id they belong to, so another job's data never shows
  const [job, setJob] = useState({ id: null, request: null, error: null })
  const [history, setHistory] = useState({ id: null, rows: [] })
  const [payments, setPayments] = useState(null)
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => setVersion((value) => value + 1), [])
  const [busy, setBusy] = useState('') // 'invoice'
  // A status the rider set with a button already had its own toast
  const quietStatus = useRef(null)

  // ---------- Load (and reload) ----------
  useEffect(() => {
    const controller = new AbortController()
    requestsApi
      .get(id, controller.signal)
      .then((request) => setJob({ id, request, error: null }))
      .catch((error) => {
        if (controller.signal.aborted) return
        const failure = { status: error?.response?.status ?? null, message: getErrorMessage(error) }
        // A network blip keeps the last good copy on screen
        setJob((current) => (current.id === id && current.request ? current : { id, request: null, error: failure }))
      })
    requestsApi
      .history(id, controller.signal)
      .then((rows) => setHistory({ id, rows }))
      .catch(() => {}) // the timeline falls back to the current status
    paymentsApi
      .forRequest(id, controller.signal)
      .then(setPayments)
      .catch(() => {})
    return () => controller.abort() // leaving the page cancels the calls
  }, [id, version])

  // ---------- Live updates ----------
  // Join this request's room (the gateway checks the job is ours) and
  // leave it when the page closes: no listener outlives the page
  useEffect(() => {
    if (!socket || !connected) return undefined
    socket.emit(SOCKET_EVENTS.REQUEST_JOIN, { requestId: id })
    return () => socket.emit(SOCKET_EVENTS.REQUEST_LEAVE, { requestId: id })
  }, [socket, connected, id])

  useSocketEvent(SOCKET_EVENTS.REQUEST_STATUS, (event) => {
    if (event.requestId === id) reload()
  })
  useSocketEvent(SOCKET_EVENTS.PAYMENT_UPDATED, (event) => {
    if (event.requestId === id) reload()
  })
  useSocketEvent(SOCKET_EVENTS.NOTIFICATION_NEW, (notification) => {
    if (notification.data?.requestId === id) reload()
  })

  // Back online after a drop: fetch once, events may have been missed
  const wasConnected = useRef(connected)
  useEffect(() => {
    if (connected && !wasConnected.current) reload()
    wasConnected.current = connected
  }, [connected, reload])

  const request = job.id === id ? job.request : null
  const loadError = job.id === id ? job.error : null
  const status = request?.status
  const payData = payments?.requestId === id ? payments : null

  // ---------- Day 9 parts: live map, ETA, demo drive ----------
  const live = useRequestTracking({ requestId: id, status })

  // While the demo drives, the phone's real GPS is paused (two sources of
  // positions would make the marker jump); back on when it stops or the
  // page closes
  const [demoRunning, setDemoRunning] = useState(false)
  useEffect(() => {
    setLocationPaused(demoRunning)
    return () => setLocationPaused(false)
  }, [demoRunning, setLocationPaused])

  // ---------- A toast for changes the rider did NOT make ----------
  // (the customer cancelled, the demo drive moved the status...)
  const lastSeen = useRef({ id: null, status: null })
  useEffect(() => {
    if (!status) return
    const before = lastSeen.current
    lastSeen.current = { id, status }
    if (before.id !== id || before.status === status) return
    if (quietStatus.current === status) {
      quietStatus.current = null
      return
    }
    const info = JOB_INFO[status]
    if (!info) return
    if (status === 'CANCELLED') toast.warning(info.text, info.label)
    else toast.info(info.text, info.label)
  }, [id, status, toast])

  // ---------- Polling fallback (tab visible only) ----------
  const waitingForMoney = status === 'COMPLETED' && payData && !payData.summary.fullyPaid
  const pollEvery = !request
    ? null
    : !connected && (isActiveStatus(status) || waitingForMoney)
      ? POLL_OFFLINE_MS
      : status === 'COMPLETED' && request.service.code === 'FUEL' && !request.receiptCheck
        ? POLL_RECEIPT_MS
        : null
  useEffect(() => {
    if (!pollEvery) return undefined
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') reload()
    }, pollEvery)
    return () => clearInterval(timer)
  }, [pollEvery, reload])

  // ---------- After the rider's own action ----------
  const changed = useCallback(
    (updated) => {
      quietStatus.current = updated.status // the button already showed a toast
      setJob({ id, request: updated, error: null })
      reload() // history + payments
      refreshStats() // dashboard numbers and the GPS target
    },
    [id, reload, refreshStats],
  )

  // The invoice PDF (shared helper, also used by the customer's page)
  const saveInvoice = async () => {
    setBusy('invoice')
    try {
      await downloadInvoice(id)
    } catch (error) {
      toast.error(error.message, 'Invoice not ready')
    } finally {
      setBusy('')
    }
  }

  // ---------- Loading and error pages ----------
  if (!request && loadError) {
    const notFound = loadError.status === 404 || loadError.status === 400
    const notYours = loadError.status === 403
    return (
      <div className={shared.page}>
        <PageHeader title="Job" back={{ to: '/provider/jobs', label: 'My jobs' }} />
        <div className="card">
          <EmptyState
            tone={notFound || notYours ? 'primary' : 'danger'}
            icon={notFound ? 'bi-search' : notYours ? 'bi-shield-lock' : 'bi-wifi-off'}
            title={notFound ? 'Job not found' : notYours ? 'This job is not assigned to you' : 'Could not load the job'}
            message={notFound || notYours ? 'Open the job from your list.' : loadError.message}
            action={
              notFound || notYours ? (
                <Link to="/provider/jobs" className="btn btn-primary">
                  My jobs
                </Link>
              ) : (
                <button type="button" className="btn btn-primary" onClick={reload}>
                  Try again
                </button>
              )
            }
          />
        </div>
      </div>
    )
  }

  if (!request) {
    return (
      <div className={shared.page} aria-busy="true">
        <PageHeader title="Job" back={{ to: '/provider/jobs', label: 'My jobs' }} />
        <Skeleton height={120} radius="1.25rem" />
        <Skeleton height={96} radius="1rem" />
        <div className="card p-3">
          <SkeletonText lines={6} />
        </div>
      </div>
    )
  }

  // ---------- The page ----------
  const info = JOB_INFO[status] ?? JOB_INFO.ACCEPTED
  const active = isActiveStatus(status)
  const done = status === 'COMPLETED'
  const cancelled = status === 'CANCELLED'
  const isFuel = request.service.code === 'FUEL'
  const etaMinutes = live.etaMinutes ?? request.etaMinutes
  const showEta = DRIVING_STATUSES.includes(status) && etaMinutes !== null
  const showMap = TRACKING_STATUSES.includes(status)
  const customer = request.customer ?? {}
  const fuelDue =
    status === 'ACCEPTED' && payData?.summary.nextPayment?.type === 'FUEL_PREPAY'
      ? payData.summary.nextPayment.amount
      : null
  const price = request.finalPrice ?? request.priceEstimate

  let subtitle = status === 'ACCEPTED' && isFuel ? info.fuelText : info.text
  if (done && payData?.summary.fullyPaid) subtitle = 'Paid in full. The customer can now rate you.'
  if (cancelled && request.cancellation?.reason) subtitle = `The customer cancelled: “${request.cancellation.reason}”`

  return (
    <div className={shared.page}>
      <PageHeader
        title={`${request.service.name} ${shortId(request.id)}`}
        subtitle={`${customer.name ?? 'Customer'} · ${request.vehicle.make} ${request.vehicle.model} · ${request.vehicle.plateNumber}`}
        back={{ to: '/provider/jobs', label: 'My jobs' }}
        actions={<StatusBadge status={status} />}
      />

      {/* What to do now, live */}
      <section
        className={`${page.hero} ${done ? page.heroDone : ''} ${cancelled ? page.heroCancelled : ''}`}
        aria-live="polite"
      >
        <div className={page.heroIcon}>
          <i className={`bi ${info.icon}`} aria-hidden="true" />
        </div>
        <div className={page.heroText}>
          <h3>{info.label}</h3>
          <p>{subtitle}</p>
          {active && (
            <span className={`${page.live} ${connected ? '' : page.offline}`}>
              {connected ? 'Live updates on' : 'Offline: refreshing every 15 seconds'}
            </span>
          )}
        </div>
        {showEta && (
          <div className={page.eta}>
            <strong>{etaMinutes === 0 ? 'Now' : `${etaMinutes} min`}</strong>
            <span>to the customer</span>
          </div>
        )}
      </section>

      {/* The job routes need the rider ONLINE (backend onlineProvider()) */}
      {active && !isOnline && (
        <div className="alert alert-warning d-flex flex-wrap align-items-center gap-2 mb-0" role="alert">
          <i className="bi bi-wifi-off" aria-hidden="true" />
          <span className="flex-grow-1">You are offline. Go online to update this job and share your location.</span>
          <LoadingButton variant="warning" className="btn-sm" loading={toggling} onClick={() => setOnline(true)}>
            Go online
          </LoadingButton>
        </div>
      )}

      {/* The step bar + the ONE next button */}
      {!cancelled && (
        <section className={`card ${styles.actionCard}`} aria-label="Next step">
          <JobSteps status={status} paid={Boolean(payData?.summary.fullyPaid)} />
          {active && (
            <JobActions request={request} fuelDue={fuelDue} onChanged={changed} onFailed={reload} onReceipt={reload} />
          )}
        </section>
      )}

      {done && <JobPayment requestId={id} data={payData} onChanged={reload} />}

      {/* Day 9: the live map with the route to the customer */}
      {showMap && (
        <LiveTracking
          tracking={live}
          status={status}
          providerName="You"
          vehicleType={profile?.vehicleType}
          customer={request}
          viewer="PROVIDER"
        >
          <div className="d-grid gap-2">
            <a
              className="btn btn-primary"
              href={directionsUrl(request.lat, request.lng)}
              target="_blank"
              rel="noreferrer"
            >
              <i className="bi bi-sign-turn-right-fill me-1" aria-hidden="true" /> Navigate with Google Maps
            </a>
            {customer.phone && (
              <a className="btn btn-outline-primary" href={`tel:${customer.phone}`}>
                <i className="bi bi-telephone-fill me-1" aria-hidden="true" /> Call {customer.name?.split(' ')[0]}
              </a>
            )}
          </div>
          <GpsNote location={location} isOnline={isOnline} />
          <DemoSimulation requestId={id} status={status} demo={live.demo} onRunningChange={setDemoRunning} />
        </LiveTracking>
      )}

      <Reveal className="row g-3" stagger>
        <div className="col-lg-7 d-flex flex-column gap-3">
          <Panel title="Timeline" icon="bi-list-check">
            <StatusTimeline history={history.id === id ? history.rows : []} status={status} />
          </Panel>

          <Panel title="Job details" icon="bi-card-checklist">
            <RequestFacts request={request} detailsText={describeDetails(request.service.code, request.details)} />
          </Panel>

          {isFuel && !cancelled && (
            <ReceiptCheckCard
              check={request.receiptCheck}
              status={status}
              requestId={id}
              onUploaded={reload}
              viewer="PROVIDER"
            />
          )}
        </div>

        <aside className="col-lg-5 d-flex flex-column gap-3">
          <Panel title="Customer" icon="bi-person-fill">
            <p className="fw-bold mb-1">{customer.name ?? 'Customer'}</p>
            <p className="small text-muted-hm mb-3" dir="auto">
              <i className="bi bi-geo-alt me-1" aria-hidden="true" />
              {request.address}
            </p>
            <div className="d-flex flex-wrap gap-2">
              {customer.phone && active && (
                <a className="btn btn-sm btn-outline-primary" href={`tel:${customer.phone}`}>
                  <i className="bi bi-telephone-fill me-1" aria-hidden="true" /> {customer.phone}
                </a>
              )}
              {active && (
                <a
                  className="btn btn-sm btn-primary"
                  href={directionsUrl(request.lat, request.lng)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <i className="bi bi-sign-turn-right-fill me-1" aria-hidden="true" /> Navigate
                </a>
              )}
            </div>
          </Panel>

          <Panel title={request.finalPrice !== null ? 'Final price' : 'Price estimate'} icon="bi-receipt">
            <PriceBreakdown
              breakdown={request.priceBreakdown}
              total={price}
              totalLabel={request.finalPrice !== null ? 'Final price' : 'Estimated total'}
              note={
                isFuel && !done && !cancelled
                  ? 'Fuel jobs are re-priced for the litres you really deliver.'
                  : 'Your share after commission is on the Earnings page.'
              }
            />
          </Panel>

          <Panel title="Actions" icon="bi-lightning-charge">
            <div className="d-grid gap-2">
              {done && (
                <LoadingButton
                  variant="outline-primary"
                  loading={busy === 'invoice'}
                  loadingText="Preparing PDF…"
                  onClick={saveInvoice}
                >
                  <i className="bi bi-file-earmark-pdf me-1" aria-hidden="true" /> Download invoice
                </LoadingButton>
              )}
              <Link to="/provider" className="btn btn-outline-secondary">
                <i className="bi bi-speedometer2 me-1" aria-hidden="true" /> Back to my dashboard
              </Link>
              {done && Number(price) > 0 && (
                <p className="small text-muted-hm mb-0 text-center">Job total {formatPKR(price)}</p>
              )}
            </div>
          </Panel>
        </aside>
      </Reveal>
    </div>
  )
}

// Is the rider's location reaching the customer?
function GpsNote({ location, isOnline }) {
  let tone = 'text-muted-hm'
  let icon = 'bi-broadcast'
  let text
  if (!isOnline) {
    text = 'Location sharing is off while you are offline.'
  } else if (location.paused) {
    icon = 'bi-play-circle'
    text = 'Your GPS is paused while the demo drive runs.'
  } else if (location.status === 'denied') {
    tone = 'text-danger'
    icon = 'bi-geo-alt'
    text = 'Location access is blocked. Allow it in the browser so the customer can follow you.'
  } else if (location.status === 'unsupported' || location.status === 'error') {
    tone = 'text-danger'
    icon = 'bi-exclamation-triangle'
    text = location.error ?? 'Your GPS is not available on this device.'
  } else if (location.sendError) {
    tone = 'text-danger'
    icon = 'bi-exclamation-triangle'
    text = location.sendError
  } else if (location.lastSentAt) {
    text = `Sharing your location every 5 s · last sent ${timeAgo(location.lastSentAt)}`
  } else {
    text = 'Finding your GPS position…'
  }
  return (
    <p className={`small mb-0 ${tone}`} role="status">
      <i className={`bi ${icon} me-1`} aria-hidden="true" />
      {text}
    </p>
  )
}
