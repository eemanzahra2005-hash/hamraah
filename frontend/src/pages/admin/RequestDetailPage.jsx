// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { adminApi } from '../../api/adminApi'
import { getErrorMessage } from '../../api/errors'
import { SOCKET_EVENTS } from '../../api/socket'
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { PriceBreakdown } from '../../components/PriceBreakdown/PriceBreakdown'
import { Reveal } from '../../components/Reveal/Reveal'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { StatusBadge } from '../../components/StatusBadge/StatusBadge'
import { StatusTimeline } from '../../components/StatusTimeline/StatusTimeline'
import { describeDetails } from '../../config/booking'
import { CANCELLABLE_STATUSES } from '../../config/requestStatus'
import { serviceStyle } from '../../config/services'
import { useKeyedFetch } from '../../hooks/useKeyedFetch'
import { useSocketEvent } from '../../hooks/useSocket'
import { useToast } from '../../hooks/useToast'
import { formatDateTime, formatDistance, formatPKR, humanize, shortId } from '../../utils/format'
import { downloadInvoice } from '../../utils/invoice'
import shared from '../customer/Customer.module.scss'
import styles from './Admin.module.scss'
import { RECEIPT_BADGE, VEHICLE_ICON } from './adminConfig'

const OverviewMap = lazy(() => import('../../components/OverviewMap/OverviewMap'))
const REASON = { min: 3, max: 300 } // CancelRequestDto.reason: @Length(3, 300)

// Day 11: /admin/requests/:id. GET /api/admin/requests/:id gives the request
// with its full history (who changed what, when) and every offer sent.
// "Cancel request" = POST /api/admin/requests/:id/cancel { reason }: for a
// STUCK request (no provider, or a provider who stopped answering). The
// customer pays no fee and money already paid from the wallet goes back.
// The backend's state machine still decides: once the work has started
// (IN_PROGRESS) nobody can cancel (409).
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export default function RequestDetailPage() {
  const { id } = useParams()
  const location = useLocation()
  const toast = useToast()
  const { data: request, error, loading, reload } = useKeyedFetch(id, (signal) => adminApi.request(id, signal))
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState('')

  // Live: request:status reaches every admin (Day 11), so the page follows
  // a status change without a refresh
  useSocketEvent(SOCKET_EVENTS.REQUEST_STATUS, (event) => {
    if (event?.requestId === id) reload()
  })

  const back = { to: `/admin/requests${location.state?.back ?? ''}`, label: 'All requests' }
  const markers = useMemo(() => (request ? mapMarkers(request) : []), [request])

  const closeCancel = () => {
    setCancelling(false)
    setReason('')
  }

  const cancel = async () => {
    setBusy('cancel')
    try {
      const result = await adminApi.cancelRequest(id, reason.trim())
      const refund = Number(result.refundedToWallet) || 0
      toast.success(
        refund > 0
          ? `${formatPKR(refund)} went back to the customer's wallet.`
          : 'The customer and provider were told.',
        'Request cancelled',
      )
      closeCancel()
    } catch (cancelError) {
      toast.error(getErrorMessage(cancelError), 'Could not cancel')
    } finally {
      setBusy('')
      reload() // the status may have changed meanwhile (e.g. the work started)
    }
  }

  const saveInvoice = async () => {
    setBusy('invoice')
    try {
      await downloadInvoice(id)
    } catch (invoiceError) {
      toast.error(invoiceError.message, 'Invoice not ready')
    } finally {
      setBusy('')
    }
  }

  if (error && !request) {
    return (
      <div className={shared.page}>
        <PageHeader title="Request" back={back} />
        <div className="card">
          <EmptyState
            tone="danger"
            icon="bi-exclamation-triangle"
            title="Could not load this request"
            message={error}
            action={
              <button type="button" className="btn btn-outline-primary" onClick={reload}>
                Try again
              </button>
            }
          />
        </div>
      </div>
    )
  }

  if (!request) {
    return (
      <div className={shared.page} aria-busy="true">
        <PageHeader title="Request" back={back} />
        <Reveal className="row g-3" stagger>
          <div className="col-lg-7">
            <div className="card card-body">
              <SkeletonText lines={8} />
            </div>
          </div>
          <div className="col-lg-5">
            <Skeleton height={300} />
          </div>
        </Reveal>
      </div>
    )
  }

  const look = serviceStyle(request.service.code)
  const canCancel = CANCELLABLE_STATUSES.includes(request.status)
  const reasonOk = reason.trim().length >= REASON.min

  return (
    <div className={shared.page} aria-busy={loading}>
      <PageHeader
        title={
          <>
            <i className={`bi ${look.icon} me-2`} style={{ color: look.color }} aria-hidden="true" />
            {request.service.name} <span className={shared.mono}>{shortId(request.id)}</span>
          </>
        }
        subtitle={`Booked ${formatDateTime(request.createdAt)} by ${request.customer.name}`}
        back={back}
        actions={
          <div className="d-flex flex-wrap gap-2">
            {request.status === 'COMPLETED' && (
              <LoadingButton variant="outline-primary" loading={busy === 'invoice'} onClick={saveInvoice}>
                <i className="bi bi-file-earmark-pdf me-1" aria-hidden="true" /> Invoice
              </LoadingButton>
            )}
            {canCancel && (
              <button type="button" className="btn btn-outline-danger" onClick={() => setCancelling(true)}>
                <i className="bi bi-x-octagon me-1" aria-hidden="true" /> Cancel request
              </button>
            )}
          </div>
        }
      />

      {request.status === 'IN_PROGRESS' && (
        <div className="alert alert-info d-flex gap-2 mb-0" role="status">
          <i className="bi bi-info-circle-fill" aria-hidden="true" />
          The work has started, so this request can no longer be cancelled. It ends when the provider completes it.
        </div>
      )}
      {request.dispatch && <DispatchNote dispatch={request.dispatch} />}

      <Reveal className="row g-3" stagger>
        <div className="col-lg-7 d-flex flex-column gap-3">
          <section className="card card-body">
            <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
              <h2 className="h6 mb-0">Booking</h2>
              <StatusBadge status={request.status} />
            </div>
            <dl className={styles.facts}>
              <Fact label="Customer" value={<Person person={request.customer} />} />
              <Fact
                label="Provider"
                value={request.provider ? <Person person={request.provider} /> : 'Not assigned yet'}
              />
              {request.partner && (
                <Fact label="Business" value={`${request.partner.businessName} (${humanize(request.partner.type)})`} />
              )}
              <Fact
                label="Vehicle"
                value={`${request.vehicle.make} ${request.vehicle.model} · ${request.vehicle.plateNumber}`}
              />
              <Fact label="Job" value={describeDetails(request.service.code, request.details)} wide />
              <Fact label="Address" value={`${request.address}${request.city ? `, ${request.city}` : ''}`} wide />
              {request.distanceKm !== null && request.distanceKm !== undefined && (
                <Fact label="Provider distance" value={formatDistance(Number(request.distanceKm))} />
              )}
              {request.etaMinutes !== null && request.etaMinutes !== undefined && (
                <Fact label="ETA" value={`${request.etaMinutes} min`} />
              )}
              <Fact
                label="OTP"
                value={
                  request.otp.verified
                    ? 'Verified'
                    : request.otp.locked
                      ? 'Locked (too many wrong codes)'
                      : `Not verified · ${request.otp.attemptsLeft} tries left`
                }
              />
              {request.completedAt && <Fact label="Completed" value={formatDateTime(request.completedAt)} />}
              {request.cancellation && (
                <>
                  <Fact label="Cancelled" value={formatDateTime(request.cancellation.at)} />
                  <Fact label="Cancellation fee" value={formatPKR(request.cancellation.fee)} />
                  <Fact label="Reason" value={request.cancellation.reason} wide />
                </>
              )}
            </dl>
          </section>

          <section className="card card-body">
            <h2 className="h6 mb-3">Price</h2>
            <PriceBreakdown
              breakdown={request.priceBreakdown}
              total={request.finalPrice ?? request.priceEstimate}
              totalLabel={request.finalPrice !== null ? 'Final price' : 'Estimate'}
            />
          </section>

          {request.receiptCheck && <ReceiptSummary request={request} />}

          <OffersCard offers={request.offers} />
        </div>

        <div className="col-lg-5 d-flex flex-column gap-3">
          <section className="card overflow-hidden">
            <Suspense fallback={<Skeleton height={280} />}>
              <OverviewMap
                markers={markers}
                fitKey={request.id}
                height={280}
                label={`Map of request ${shortId(request.id)}`}
              />
            </Suspense>
          </section>

          <section className="card card-body">
            <h2 className="h6 mb-3">Status timeline</h2>
            <StatusTimeline history={request.history} status={request.status} notes={false} />
          </section>

          <section className="card card-body">
            <h2 className="h6 mb-3">Who did what</h2>
            {request.history.length === 0 ? (
              <p className="small text-muted-hm mb-0">No changes recorded.</p>
            ) : (
              <ol className="list-unstyled mb-0 d-flex flex-column gap-2">
                {request.history.map((entry, index) => (
                  <li key={`${entry.status}-${entry.at}-${index}`} className="small">
                    <div className="d-flex justify-content-between gap-2">
                      <strong>{humanize(entry.status)}</strong>
                      <time className="text-muted-hm text-nowrap" dateTime={entry.at}>
                        {formatDateTime(entry.at)}
                      </time>
                    </div>
                    <div className="text-muted-hm">
                      {entry.changedBy ? `${entry.changedBy.name} (${humanize(entry.changedBy.role)})` : 'System'}
                      {entry.note && ` · ${entry.note}`}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </Reveal>

      <ConfirmModal
        show={cancelling}
        title={`Cancel request ${shortId(request.id)}?`}
        message={`It is ${humanize(request.status).toLowerCase()} now. The customer pays no cancellation fee, any wallet payment goes back to them, and the provider is released.`}
        icon="bi-x-octagon-fill"
        variant="danger"
        confirmLabel="Cancel request"
        cancelLabel="Keep it"
        loading={busy === 'cancel'}
        confirmDisabled={!reasonOk}
        onConfirm={cancel}
        onCancel={closeCancel}
      >
        <label htmlFor="admin-cancel-reason" className="form-label fw-semibold small">
          Reason (the customer sees it)
        </label>
        <textarea
          id="admin-cancel-reason"
          className="form-control"
          rows={3}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          minLength={REASON.min}
          maxLength={REASON.max}
          placeholder="e.g. No provider answered for 20 minutes"
        />
        <div className="form-text">
          {reason.trim().length}/{REASON.max} · at least {REASON.min} characters. Saved as “Cancelled by Hamraah
          support: …”.
        </div>
      </ConfirmModal>
    </div>
  )
}

// The points on the small map: the customer, the provider (if the job is
// running) and, for TOWING, the drop-off
function mapMarkers(request) {
  const look = serviceStyle(request.service.code)
  const list = [
    {
      id: 'customer',
      lat: request.lat,
      lng: request.lng,
      kind:
        request.status === 'SEARCHING'
          ? 'searching'
          : ['COMPLETED', 'CANCELLED'].includes(request.status)
            ? 'done'
            : 'request',
      icon: look.icon,
      label: `${request.customer.name} · ${request.address}`,
    },
  ]
  const at = request.provider?.location
  if (at) {
    list.push({
      id: 'provider',
      lat: at.lat,
      lng: at.lng,
      kind: 'provider',
      icon: VEHICLE_ICON[request.provider.vehicleType] ?? 'bi-person-fill',
      label: `${request.provider.name} (last known position)`,
    })
  }
  const { dropOffLat, dropOffLng, dropOffAddress } = request.details ?? {}
  if (typeof dropOffLat === 'number' && typeof dropOffLng === 'number') {
    list.push({
      id: 'drop',
      lat: dropOffLat,
      lng: dropOffLng,
      kind: 'done',
      icon: 'bi-flag-fill',
      label: `Drop-off · ${dropOffAddress}`,
    })
  }
  return list
}

// SEARCHING: what the dispatcher is doing (Day 4 DispatchInfo: round,
// offersThisRound / maxOffersPerRound, waitingFor, noProviderAvailable)
function DispatchNote({ dispatch }) {
  const stuck = dispatch.noProviderAvailable
  return (
    <div className={`alert ${stuck ? 'alert-danger' : 'alert-info'} d-flex gap-2 mb-0`} role="status">
      <i className={`bi ${stuck ? 'bi-exclamation-triangle-fill' : 'bi-broadcast'}`} aria-hidden="true" />
      <div>
        {stuck
          ? 'Every provider nearby was asked and none accepted. The customer can search again, or you can cancel this request.'
          : dispatch.waitingFor
            ? `Round ${dispatch.round}: waiting for ${dispatch.waitingFor.providerName} to answer (offer ${dispatch.offersThisRound} of ${dispatch.maxOffersPerRound}).`
            : `Round ${dispatch.round}: looking for the next provider (${dispatch.offersThisRound} of ${dispatch.maxOffersPerRound} offers sent).`}
      </div>
    </div>
  )
}

function ReceiptSummary({ request }) {
  const check = request.receiptCheck
  const badge = RECEIPT_BADGE[check.status]
  return (
    <section className="card card-body">
      <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
        <h2 className="h6 mb-0">Fuel receipt</h2>
        <span
          className={`badge rounded-pill bg-${badge.tone}-subtle text-${badge.tone}-emphasis border border-${badge.tone}-subtle`}
        >
          <i className={`bi ${badge.icon} me-1`} aria-hidden="true" />
          {badge.label}
        </span>
      </div>
      <dl className={styles.facts}>
        <Fact label="Litres read" value={check.litresRead !== null ? `${check.litresRead} L` : 'Not read'} />
        <Fact label="Litres expected" value={`${check.expectedLitres} L`} />
        <Fact label="Amount read" value={check.amountRead !== null ? formatPKR(check.amountRead) : 'Not read'} />
        <Fact label="Amount expected" value={formatPKR(check.expectedAmount)} />
        {check.review && (
          <Fact
            label="Admin review"
            value={`${check.review.byName}: ${check.review.note} (${formatDateTime(check.review.at)})`}
            wide
          />
        )}
      </dl>
      <Link
        to={`/admin/receipts?receipt=${check.status}&id=${request.id}`}
        className="btn btn-sm btn-outline-primary mt-3 align-self-start"
      >
        <i className="bi bi-receipt me-1" aria-hidden="true" /> Open in fuel receipts
      </Link>
    </section>
  )
}

// OfferStatus (backend): OFFERED, ACCEPTED, REJECTED, EXPIRED
const OFFER_TONE = { ACCEPTED: 'success', OFFERED: 'info', REJECTED: 'danger', EXPIRED: 'secondary' }

// Admin only: who the request was offered to and what they answered
function OffersCard({ offers }) {
  return (
    <section className="card overflow-hidden">
      <div className="card-body pb-2">
        <h2 className="h6 mb-0">Offers sent ({offers.length})</h2>
      </div>
      {offers.length === 0 ? (
        <p className="small text-muted-hm px-3 pb-3 mb-0">No provider was offered this job.</p>
      ) : (
        <div className="table-responsive">
          <table className={`table table-sm ${styles.table}`}>
            <thead>
              <tr>
                <th scope="col">Round</th>
                <th scope="col">Provider</th>
                <th scope="col">Distance</th>
                <th scope="col">Answer</th>
                <th scope="col" className="d-none d-md-table-cell">
                  Sent
                </th>
              </tr>
            </thead>
            <tbody>
              {offers.map((offer) => {
                const tone = OFFER_TONE[offer.status] ?? 'secondary'
                return (
                  <tr key={offer.id}>
                    <td>{offer.round}</td>
                    <td>{offer.provider.name}</td>
                    <td className="text-nowrap">
                      {formatDistance(Number(offer.distanceKm))}
                      {offer.etaMinutes !== null && ` · ${offer.etaMinutes} min`}
                    </td>
                    <td>
                      <span className={`badge rounded-pill bg-${tone}-subtle text-${tone}-emphasis`}>
                        {humanize(offer.status)}
                      </span>
                      {offer.rejectReason && <div className="small text-muted-hm">{offer.rejectReason}</div>}
                    </td>
                    <td className="d-none d-md-table-cell small text-nowrap">{formatDateTime(offer.offeredAt)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function Person({ person }) {
  return (
    <>
      {person.name}
      {person.phone && (
        <a href={`tel:${person.phone}`} className="d-block small fw-normal">
          <i className="bi bi-telephone me-1" aria-hidden="true" />
          {person.phone}
        </a>
      )}
    </>
  )
}

function Fact({ label, value, wide = false }) {
  return (
    <div className={wide ? styles.factWide : undefined}>
      <dt>{label}</dt>
      <dd>{value || '—'}</dd>
    </div>
  )
}
