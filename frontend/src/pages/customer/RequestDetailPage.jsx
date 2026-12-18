// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors'
import { paymentsApi } from '../../api/paymentsApi'
import { requestsApi } from '../../api/requestsApi'
import { SOCKET_EVENTS } from '../../api/socket'
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { LiveTracking } from '../../components/LiveTracking/LiveTracking'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { PriceBreakdown } from '../../components/PriceBreakdown/PriceBreakdown'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { SosButton } from '../../components/SosButton/SosButton'
import { StatusBadge } from '../../components/StatusBadge/StatusBadge'
import { StatusTimeline } from '../../components/StatusTimeline/StatusTimeline'
import { describeDetails } from '../../config/booking'
import {
  CANCELLABLE_STATUSES,
  DRIVING_STATUSES,
  FEE_STATUSES,
  STATUS_INFO,
  TRACKING_STATUSES,
  isActiveStatus,
} from '../../config/requestStatus'
import {
  bookingStatusReceived,
  cancelBooking,
  clearCurrentBooking,
  fetchBooking,
  retryBooking,
  selectBookings,
} from '../../features/bookings/bookingsSlice'
import { useRequestTracking } from '../../hooks/useRequestTracking'
import { useSocket, useSocketEvent } from '../../hooks/useSocket'
import { useToast } from '../../hooks/useToast'
import { formatPKR, shortId } from '../../utils/format'
import { DemoSimulation } from './request/DemoSimulation'
import { OtpCard, Panel, ProviderCard, ReceiptCheckCard, RequestFacts, ShareCard } from './request/RequestCards'
import { PaymentPanel } from './request/PaymentPanel'
import { ReviewPanel } from './request/ReviewPanel'
import styles from './Customer.module.scss'
import page from './request/Request.module.scss'

const REASON = { min: 3, max: 300 } // CancelRequestDto: @Length(3, 300)
const QUICK_REASONS = ['Fixed it myself', 'Provider is taking too long', 'Booked by mistake', 'Found help nearby']
const POLL_OFFLINE_MS = 15_000 // socket down: ask the server every 15 s
const POLL_SEARCHING_MS = 10_000 // the dispatch moves to the next provider every few seconds
const POLL_RECEIPT_MS = 30_000 // the fuel receipt check sends the customer no live event

// /customer/requests/:id: one request from start to finish.
// Data: GET /api/requests/:id (Redux "current"), GET /api/requests/:id/history
// and GET /api/payments/requests/:id.
// Live: the page joins the request's Socket.io room; every "request:status"
// or "payment:updated" event reloads the three calls. If the socket is down
// it polls instead, so the page still moves on (just a little later).
// Day 9: from ACCEPTED to IN_PROGRESS a LIVE MAP replaces the Day 8
// placeholder (useRequestTracking + LiveTracking), and every status change
// shows a toast.
export default function RequestDetailPage() {
  const { id } = useParams()
  const dispatch = useDispatch()
  const toast = useToast()
  const { socket, connected } = useSocket()
  const { current, currentStatus, currentError } = useSelector(selectBookings)

  // History and payments are saved WITH the id they belong to, so the page
  // never shows the last request's rows while the new ones load
  const [history, setHistory] = useState({ id: null, rows: [] })
  const [payments, setPayments] = useState(null)
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => setVersion((value) => value + 1), [])

  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState('') // 'cancel' | 'retry' | 'invoice'
  // A status change the customer caused (cancel, search again) already has
  // its own toast: this one is not announced a second time
  const quietStatus = useRef(null)

  // ---------- Load (and reload) ----------
  useEffect(() => {
    const controller = new AbortController()
    const booking = dispatch(fetchBooking(id))
    requestsApi
      .history(id, controller.signal)
      .then((rows) => setHistory({ id, rows }))
      .catch(() => {}) // the timeline falls back to the current status
    paymentsApi
      .forRequest(id, controller.signal)
      .then(setPayments)
      .catch(() => {}) // keep the last good copy on a network blip
    // Leaving (or reloading again) cancels the calls still running
    return () => {
      controller.abort()
      booking.abort()
    }
  }, [dispatch, id, version])

  // Forget the request when the page closes (the next one starts clean)
  useEffect(() => () => dispatch(clearCurrentBooking()), [dispatch])

  // ---------- Live updates ----------
  // Join this request's room (the gateway checks it is ours) and leave on exit
  useEffect(() => {
    if (!socket || !connected) return undefined
    socket.emit(SOCKET_EVENTS.REQUEST_JOIN, { requestId: id })
    return () => socket.emit(SOCKET_EVENTS.REQUEST_LEAVE, { requestId: id })
  }, [socket, connected, id])

  useSocketEvent(SOCKET_EVENTS.REQUEST_STATUS, (event) => {
    if (event.requestId !== id) return
    dispatch(bookingStatusReceived(event)) // the badge changes at once...
    reload() // ...then the full view (provider, OTP, price) is fetched
  })
  useSocketEvent(SOCKET_EVENTS.PAYMENT_UPDATED, (event) => {
    if (event.requestId === id) reload()
  })
  // Any notification about this request (e.g. a refund) may change the page
  useSocketEvent(SOCKET_EVENTS.NOTIFICATION_NEW, (notification) => {
    if (notification.data?.requestId === id) reload()
  })

  // Back online after a drop: fetch once, events may have been missed
  const wasConnected = useRef(connected)
  useEffect(() => {
    if (connected && !wasConnected.current) reload()
    wasConnected.current = connected
  }, [connected, reload])

  const request = current?.id === id ? current : null
  const status = request?.status

  // ---------- Day 9: live tracking ----------
  // Map data, ETA and the socket's provider:location events (custom hook)
  const live = useRequestTracking({ requestId: id, status })

  // A toast on EVERY status change, whether it came by socket or by
  // polling: we compare with the last status we saw for THIS request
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
    const step = STATUS_INFO[status] ?? STATUS_INFO.REQUESTED
    const show = status === 'COMPLETED' ? toast.success : status === 'CANCELLED' ? toast.warning : toast.info
    show(step.text, step.label)
  }, [id, status, toast])

  // "Provider is nearby" (under 300 m) also gets ONE toast, when it starts
  const nearby = live.driving && live.nearby
  const wasNearby = useRef(false)
  useEffect(() => {
    if (nearby && !wasNearby.current) {
      toast.info(
        'Less than 300 m away. Get ready to meet them.',
        `${current?.provider?.name ?? 'Your provider'} is nearby`,
      )
    }
    wasNearby.current = nearby
  }, [nearby, toast, current?.provider?.name])
  const payData = payments?.requestId === id ? payments : null
  const waitingForMoney = status === 'COMPLETED' && payData && !payData.summary.fullyPaid
  const pollEvery = !request
    ? null
    : status === 'SEARCHING'
      ? POLL_SEARCHING_MS
      : !connected && (isActiveStatus(status) || waitingForMoney)
        ? POLL_OFFLINE_MS
        : status === 'COMPLETED' && request.service.code === 'FUEL' && !request.receiptCheck
          ? POLL_RECEIPT_MS
          : null

  // Polling fallback (only while the tab is visible: no wasted calls)
  useEffect(() => {
    if (!pollEvery) return undefined
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') reload()
    }, pollEvery)
    return () => clearInterval(timer)
  }, [pollEvery, reload])

  // ---------- Actions ----------
  const closeCancel = useCallback(() => {
    setCancelling(false)
    setReason('')
  }, [])

  const cancel = async () => {
    setBusy('cancel')
    quietStatus.current = 'CANCELLED'
    try {
      const result = await dispatch(cancelBooking({ id, reason: reason.trim() })).unwrap()
      const fee = Number(result.cancellation?.fee) || 0
      const refund = Number(result.refundedToWallet) || 0
      const parts = ['Your request was cancelled.']
      if (fee > 0) parts.push(`A cancellation fee of ${formatPKR(fee)} applies.`)
      if (refund > 0) parts.push(`${formatPKR(refund)} went back to your wallet.`)
      toast.success(parts.join(' '), 'Request cancelled')
      closeCancel()
      reload()
    } catch (error) {
      toast.error(error?.message ?? 'Could not cancel the request.')
      reload() // the status may have changed meanwhile (e.g. work started)
    } finally {
      setBusy('')
    }
  }

  const retry = async () => {
    setBusy('retry')
    quietStatus.current = 'SEARCHING'
    try {
      await dispatch(retryBooking(id)).unwrap()
      toast.info('We are asking the providers nearby again.', 'Searching again')
      reload()
    } catch (error) {
      toast.error(error?.message ?? 'Could not search again.')
    } finally {
      setBusy('')
    }
  }

  // The invoice is a PDF (binary), so it is fetched as a Blob WITH the
  // login token and saved through a temporary object URL: a plain <a href>
  // to the API would not send the Authorization header.
  const downloadInvoice = async () => {
    setBusy('invoice')
    try {
      const blob = await requestsApi.invoice(id)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `hamraah-invoice-${shortId(id).slice(1)}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (error) {
      // With responseType 'blob', the JSON error body is a Blob too
      let message = getErrorMessage(error)
      const body = error?.response?.data
      if (body instanceof Blob) {
        try {
          message = JSON.parse(await body.text()).message ?? message
        } catch {
          // not JSON: keep the general message
        }
      }
      toast.error(message, 'Invoice not ready')
    } finally {
      setBusy('')
    }
  }

  // ---------- Loading and error pages ----------
  if (!request && currentStatus === 'failed') {
    const notFound = currentError?.status === 404 || currentError?.status === 400
    const notYours = currentError?.status === 403
    return (
      <div className={styles.page}>
        <PageHeader title="Request" back={{ to: '/customer/requests', label: 'My requests' }} />
        <div className="card">
          <EmptyState
            tone={notFound || notYours ? 'primary' : 'danger'}
            icon={notFound ? 'bi-search' : notYours ? 'bi-shield-lock' : 'bi-wifi-off'}
            title={
              notFound ? 'Request not found' : notYours ? 'This request is not yours' : 'Could not load the request'
            }
            message={
              notFound || notYours
                ? 'Check the link, or open the request from your list.'
                : (currentError?.message ?? 'Please try again.')
            }
            action={
              notFound || notYours ? (
                <Link to="/customer/requests" className="btn btn-primary">
                  My requests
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
      <div className={styles.page} aria-busy="true">
        <PageHeader title="Request" back={{ to: '/customer/requests', label: 'My requests' }} />
        <Skeleton height={120} radius="1.25rem" />
        <div className="row g-3 mt-1">
          <div className="col-lg-8">
            <div className="card p-3">
              <SkeletonText lines={6} />
            </div>
          </div>
          <div className="col-lg-4">
            <div className="card p-3">
              <SkeletonText lines={4} />
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ---------- The page ----------
  const info = STATUS_INFO[status] ?? STATUS_INFO.REQUESTED
  const active = isActiveStatus(status)
  const done = status === 'COMPLETED'
  const cancelled = status === 'CANCELLED'
  const dispatchInfo = request.dispatch
  const noProvider = status === 'SEARCHING' && dispatchInfo?.noProviderAvailable
  // The hero's ETA: the live one (Day 9) when known, else the one saved at accept
  const etaMinutes = live.etaMinutes ?? request.etaMinutes
  const showEta = DRIVING_STATUSES.includes(status) && etaMinutes !== null
  const showMap = TRACKING_STATUSES.includes(status) && request.provider
  const canCancel = CANCELLABLE_STATUSES.includes(status)
  const feeWarning = FEE_STATUSES.includes(status) && !request.otp?.locked
  const detailsText = describeDetails(request.service.code, request.details)
  const price = request.finalPrice ?? request.priceEstimate
  const reasonOk = reason.trim().length >= REASON.min

  let subtitle = info.text
  if (status === 'SEARCHING' && dispatchInfo?.message) subtitle = dispatchInfo.message
  if (cancelled && request.cancellation?.reason) subtitle = `Cancelled: ${request.cancellation.reason}`
  // Fuel jobs: the rider may only leave the pump once the fuel is paid (or
  // cash on delivery is chosen), so tell the customer it is their turn
  const fuelDue = active && payData?.summary.nextPayment?.type === 'FUEL_PREPAY'

  return (
    <div className={styles.page}>
      <PageHeader
        title={`${request.service.name} ${shortId(request.id)}`}
        subtitle={`${request.vehicle.make} ${request.vehicle.model} · ${request.vehicle.plateNumber}`}
        back={{ to: '/customer/requests', label: 'My requests' }}
        actions={<StatusBadge status={status} />}
      />

      {/* Status hero: what is happening now, live */}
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
            <span>{live.etaMinutes !== null ? 'Live arrival time' : 'Estimated arrival'}</span>
          </div>
        )}
      </section>

      {fuelDue && (
        <div className="alert alert-info d-flex flex-wrap align-items-center gap-2 mb-0" role="alert">
          <i className="bi bi-fuel-pump-fill" aria-hidden="true" />
          <span className="flex-grow-1">
            {request.provider?.name ?? 'The rider'} is waiting at the pump. Pay{' '}
            {formatPKR(payData.summary.nextPayment.amount)} for the fuel, or choose cash on delivery, so they can set
            off.
          </span>
          <a href="#payment" className="btn btn-sm btn-primary">
            Pay now
          </a>
        </div>
      )}

      {noProvider && (
        <div className="alert alert-warning d-flex flex-wrap align-items-center gap-2 mb-0" role="alert">
          <i className="bi bi-exclamation-triangle-fill" aria-hidden="true" />
          <span className="flex-grow-1">{dispatchInfo.message ?? 'No provider could take your job right now.'}</span>
          <LoadingButton variant="warning" className="btn-sm" loading={busy === 'retry'} onClick={retry}>
            Search again
          </LoadingButton>
        </div>
      )}

      {/* Day 9: the live map (replaces the Day 8 placeholder) */}
      {showMap && (
        <LiveTracking
          tracking={live}
          status={status}
          providerName={request.provider.name}
          vehicleType={request.provider.vehicleType}
          customer={request}
        >
          <DemoSimulation requestId={id} status={status} demo={live.demo} />
        </LiveTracking>
      )}

      <div className="row g-3">
        <div className="col-lg-8 d-flex flex-column gap-3">
          <Panel title="Timeline" icon="bi-list-check">
            <StatusTimeline history={history.id === id ? history.rows : []} status={status} />
          </Panel>

          <Panel title="Request details" icon="bi-card-checklist">
            <RequestFacts request={request} detailsText={detailsText} />
          </Panel>

          {(done || payData?.payments.length > 0 || payData?.summary.nextPayment) && (
            <div id="payment">
              <PaymentPanel requestId={id} data={payData} onPaid={reload} />
            </div>
          )}

          {done && payData?.summary.fullyPaid && request.provider && (
            <ReviewPanel requestId={id} providerName={request.provider.name} />
          )}
          {/* Reviews are for paid jobs only: say why the stars are not here yet */}
          {done && payData && !payData.summary.fullyPaid && !payData.summary.nextPayment && (
            <Panel title="Rate your provider" icon="bi-star">
              <p className="small text-muted-hm mb-0">
                You can rate {request.provider?.name ?? 'the provider'} as soon as they confirm your cash payment.
              </p>
            </Panel>
          )}

          {request.service.code === 'FUEL' && !cancelled && (
            <ReceiptCheckCard check={request.receiptCheck} status={status} requestId={id} onUploaded={reload} />
          )}
        </div>

        <aside className="col-lg-4 d-flex flex-column gap-3">
          {!cancelled && !done && <OtpCard otp={request.otp} />}

          {request.provider ? (
            <ProviderCard provider={request.provider} partner={request.partner} />
          ) : (
            active && (
              <Panel title="Provider" icon="bi-person-badge">
                <p className="small text-muted-hm mb-0">
                  <span className="spinner-grow spinner-grow-sm text-primary me-2" aria-hidden="true" />
                  {dispatchInfo?.waitingFor
                    ? `Waiting for ${dispatchInfo.waitingFor.providerName} to accept…`
                    : 'Looking for the best provider near you…'}
                </p>
              </Panel>
            )
          )}

          <Panel title={request.finalPrice !== null ? 'Price' : 'Price estimate'} icon="bi-receipt">
            <PriceBreakdown
              breakdown={request.priceBreakdown}
              total={price}
              totalLabel={request.finalPrice !== null ? 'Final price' : 'Estimated total'}
              note={
                request.finalPrice === null && !cancelled
                  ? 'The final price is fixed by the server when the job is done.'
                  : undefined
              }
            />
          </Panel>

          {active && <ShareCard shareToken={request.shareToken} />}

          <Panel title="Actions" icon="bi-lightning-charge">
            <div className="d-grid gap-2">
              {done && (
                <LoadingButton
                  variant="outline-primary"
                  loading={busy === 'invoice'}
                  loadingText="Preparing PDF…"
                  onClick={downloadInvoice}
                >
                  <i className="bi bi-file-earmark-pdf me-1" aria-hidden="true" /> Download invoice
                </LoadingButton>
              )}
              {canCancel && (
                <button type="button" className="btn btn-outline-danger" onClick={() => setCancelling(true)}>
                  <i className="bi bi-x-circle me-1" aria-hidden="true" /> Cancel request
                </button>
              )}
              {active && (
                <SosButton
                  requestId={id}
                  variant="small"
                  fallbackLocation={{ lat: Number(request.lat), lng: Number(request.lng) }}
                />
              )}
              {!active && (
                <Link to={`/customer/book?vehicle=${request.vehicle.id}`} className="btn btn-primary">
                  <i className="bi bi-lightning-charge-fill me-1" aria-hidden="true" /> Book again
                </Link>
              )}
            </div>
          </Panel>
        </aside>
      </div>

      <ConfirmModal
        show={cancelling}
        title="Cancel this request?"
        icon="bi-x-octagon-fill"
        variant="danger"
        message={
          feeWarning
            ? 'A provider has already accepted and is coming to you, so a cancellation fee applies. Any amount you prepaid goes back to your wallet.'
            : 'No provider is on the way yet, so cancelling is free.'
        }
        confirmLabel="Yes, cancel"
        cancelLabel="Keep request"
        loading={busy === 'cancel'}
        confirmDisabled={!reasonOk}
        onConfirm={cancel}
        onCancel={closeCancel}
      >
        <label htmlFor="cancel-reason" className="form-label">
          Why are you cancelling?
        </label>
        <div className="d-flex flex-wrap gap-1 mb-2">
          {QUICK_REASONS.map((text) => (
            <button
              key={text}
              type="button"
              className={`btn btn-sm ${reason === text ? 'btn-primary' : 'btn-outline-secondary'}`}
              onClick={() => setReason(text)}
            >
              {text}
            </button>
          ))}
        </div>
        <textarea
          id="cancel-reason"
          className="form-control"
          rows={2}
          maxLength={REASON.max}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Or write your own reason"
          aria-describedby="cancel-reason-help"
          dir="auto"
        />
        <div id="cancel-reason-help" className="form-text">
          At least {REASON.min} characters. The provider sees this reason.
        </div>
      </ConfirmModal>
    </div>
  )
}
