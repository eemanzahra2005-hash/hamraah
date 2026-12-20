// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/adminApi'
import { getErrorMessage } from '../../api/errors'
import { SOCKET_EVENTS } from '../../api/socket'
import { requestsApi } from '../../api/requestsApi'
import { CANCELLABLE_STATUSES, isActiveStatus } from '../../config/requestStatus'
import { serviceStyle } from '../../config/services'
import { useKeyedFetch } from '../../hooks/useKeyedFetch'
import { useSocketEvent } from '../../hooks/useSocket'
import { useToast } from '../../hooks/useToast'
import { VEHICLE_ICON } from '../../pages/admin/adminConfig'
import { formatDateTime, formatDistance, formatPKR, humanize, shortId } from '../../utils/format'
import { downloadInvoice } from '../../utils/invoice'
import { ConfirmModal } from '../ConfirmModal/ConfirmModal'
import { Drawer, DrawerFacts, DrawerPerson, DrawerSection } from '../Drawer/Drawer'
import { EmptyState } from '../EmptyState/EmptyState'
import { LoadingButton } from '../LoadingButton/LoadingButton'
import { RelativeTime } from '../RelativeTime/RelativeTime'
import { ServiceIcon } from '../ServiceIcon/ServiceIcon'
import { Skeleton, SkeletonText } from '../Skeleton/Skeleton'
import { StatusBadge } from '../StatusBadge/StatusBadge'
import { StatusTimeline } from '../StatusTimeline/StatusTimeline'

const OverviewMap = lazy(() => import('../OverviewMap/OverviewMap'))

const REASON = { min: 3, max: 300 } // CancelRequestDto.reason: @Length(3, 300)
// The full page of a request, per portal (live tracking, OTP, payment ...)
const FULL_PAGE = {
  ADMIN: (id) => `/admin/requests/${id}`,
  CUSTOMER: (id) => `/customer/requests/${id}`,
  PROVIDER: (id) => `/provider/jobs/${id}`,
  PARTNER: (id) => `/partner/jobs/${id}`,
}

// Admins get the request WITH its history and offers in one call; the
// others read the request and its timeline (GET /requests/:id/history)
function loadRequest(role, id, signal, options) {
  if (role === 'ADMIN') return adminApi.request(id, signal, options)
  return Promise.all([
    requestsApi.get(id, signal, options),
    requestsApi.history(id, signal, options).catch(() => []), // the timeline can still draw the past steps
  ]).then(([request, history]) => ({ ...request, history }))
}

// UI round "professional tables": the details drawer of a request (admin
// Requests, customer My requests, provider My jobs, partner Jobs).
// It shows the facts, the people (with a call button where the backend
// gives the phone), a mini map, the status timeline and the actions of
// the viewer's role. It follows the request LIVE: a request:status event
// for it reloads it silently (the badge animates to the new status).
//
// `shownId` keeps the last id while the drawer slides out, so its content
// does not go blank during the exit animation.
export function RequestDrawer({ id, role, onClose, onChanged }) {
  const toast = useToast()
  const [shownId, setShownId] = useState(id)
  if (id && id !== shownId) setShownId(id)

  const request = useKeyedFetch(shownId ? `${role}:${shownId}` : 'none', (signal, options) =>
    shownId ? loadRequest(role, shownId, signal, options) : Promise.resolve(null),
  )
  const data = request.data ?? (request.previous?.id === shownId ? request.previous : null)

  useSocketEvent(SOCKET_EVENTS.REQUEST_STATUS, (event) => {
    if (id && event?.requestId === id) request.refresh()
  })
  // Opened again for the same request: check for news silently (the
  // first opening is loaded by the fetch itself, refresh() then does nothing)
  const { refresh } = request
  useEffect(() => {
    if (id) refresh()
  }, [id, refresh])

  // ---------- Admin: cancel ----------
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState('')
  const closeCancel = () => {
    setCancelling(false)
    setReason('')
  }
  const cancel = async () => {
    setBusy('cancel')
    try {
      const result = await adminApi.cancelRequest(shownId, reason.trim())
      const refund = Number(result.refundedToWallet) || 0
      toast.success(
        refund > 0
          ? `${formatPKR(refund)} went back to the customer's wallet.`
          : 'The customer and provider were told.',
        'Request cancelled',
      )
      closeCancel()
      onChanged?.()
    } catch (error) {
      toast.error(getErrorMessage(error), 'Could not cancel')
    } finally {
      setBusy('')
      request.refresh()
    }
  }

  const saveInvoice = async () => {
    setBusy('invoice')
    try {
      await downloadInvoice(shownId)
    } catch (error) {
      toast.error(error.message, 'Invoice not ready')
    } finally {
      setBusy('')
    }
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast.success('Anyone signed in as admin can open it.', 'Link copied')
    } catch {
      toast.error('Your browser did not allow copying.', 'Could not copy')
    }
  }

  const markers = useMemo(() => (data ? mapMarkers(data, role) : []), [data, role])
  const title = data ? `${data.service.name} ${shortId(data.id)}` : shownId ? `Request ${shortId(shownId)}` : 'Request'

  return (
    <Drawer
      open={Boolean(id)}
      onClose={onClose}
      title={title}
      subtitle={
        data && (
          <>
            <RelativeTime iso={data.createdAt} /> · {data.city}
          </>
        )
      }
      media={data ? <ServiceIcon code={data.service.code} size={36} /> : <Skeleton circle width={44} height={44} />}
      badge={data && <StatusBadge status={data.status} />}
      footer={
        data && (
          <Actions
            role={role}
            request={data}
            busy={busy}
            onInvoice={saveInvoice}
            onCopy={copyLink}
            onCancel={() => setCancelling(true)}
          />
        )
      }
    >
      {request.error && !data ? (
        <EmptyState
          compact
          tone="danger"
          icon="bi-exclamation-triangle"
          title="Could not load this request"
          message={request.error}
          action={
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={request.reload}>
              Try again
            </button>
          }
        />
      ) : !data ? (
        <DrawerSkeleton />
      ) : (
        <>
          <DrawerFacts
            items={[
              {
                label: data.finalPrice !== null ? 'Price' : 'Estimate',
                value: formatPKR(data.finalPrice ?? data.priceEstimate),
              },
              { label: 'Vehicle', value: `${data.vehicle.make} ${data.vehicle.model} · ${data.vehicle.plateNumber}` },
              isActiveStatus(data.status) && data.etaMinutes ? { label: 'ETA', value: `${data.etaMinutes} min` } : null,
              data.distanceKm ? { label: 'Distance', value: formatDistance(Number(data.distanceKm)) } : null,
              data.partner ? { label: 'Business', value: data.partner.businessName } : null,
              role === 'ADMIN' && data.offers ? { label: 'Offers sent', value: data.offers.length } : null,
              data.completedAt ? { label: 'Completed', value: formatDateTime(data.completedAt) } : null,
              data.cancellation ? { label: 'Cancelled', value: formatDateTime(data.cancellation.at) } : null,
              data.cancellation && Number(data.cancellation.fee) > 0
                ? { label: 'Cancellation fee', value: formatPKR(data.cancellation.fee) }
                : null,
              data.cancellation?.reason ? { label: 'Reason', value: data.cancellation.reason, wide: true } : null,
              { label: 'Address', value: data.address, wide: true },
            ]}
          />

          {(data.customer || data.provider) && (
            <DrawerSection title="People" icon="bi-people">
              {data.customer && (
                <DrawerPerson
                  name={data.customer.name}
                  role="Customer"
                  phone={isActiveStatus(data.status) || role === 'ADMIN' ? data.customer.phone : undefined}
                />
              )}
              {data.provider && (
                <DrawerPerson
                  name={data.provider.name}
                  role="Provider"
                  sub={
                    data.provider.ratingCount
                      ? `★ ${Number(data.provider.ratingAvg).toFixed(1)} (${data.provider.ratingCount})`
                      : humanize(data.provider.vehicleType ?? '')
                  }
                  phone={role !== 'PROVIDER' && isActiveStatus(data.status) ? data.provider.phone : undefined}
                />
              )}
            </DrawerSection>
          )}

          {markers.length > 0 && (
            <DrawerSection title="Location" icon="bi-geo-alt">
              <Suspense fallback={<Skeleton height={190} radius={12} />}>
                <OverviewMap
                  markers={markers}
                  fitKey={data.id}
                  height={190}
                  label={`Map of request ${shortId(data.id)}`}
                />
              </Suspense>
            </DrawerSection>
          )}

          <DrawerSection title="Timeline" icon="bi-clock-history">
            <StatusTimeline history={data.history ?? []} status={data.status} notes={role === 'CUSTOMER'} />
          </DrawerSection>
        </>
      )}

      {role === 'ADMIN' && data && (
        <ConfirmModal
          show={cancelling}
          title={`Cancel request ${shortId(data.id)}?`}
          message={`It is ${humanize(data.status).toLowerCase()} now. The customer pays no cancellation fee, any wallet payment goes back to them, and the provider is released.`}
          icon="bi-x-octagon-fill"
          variant="danger"
          confirmLabel="Cancel request"
          cancelLabel="Keep it"
          loading={busy === 'cancel'}
          confirmDisabled={reason.trim().length < REASON.min}
          onConfirm={cancel}
          onCancel={closeCancel}
        >
          <label htmlFor="drawer-cancel-reason" className="form-label fw-semibold small">
            Reason (the customer sees it)
          </label>
          <textarea
            id="drawer-cancel-reason"
            className="form-control"
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            minLength={REASON.min}
            maxLength={REASON.max}
            placeholder="e.g. No provider answered for 20 minutes"
          />
          <div className="form-text">
            {reason.trim().length}/{REASON.max} · at least {REASON.min} characters.
          </div>
        </ConfirmModal>
      )}
    </Drawer>
  )
}

// The buttons at the bottom, per role. The first one always opens the full
// page (live tracking, OTP, payment, chat-like timeline notes).
function Actions({ role, request, busy, onInvoice, onCopy, onCancel }) {
  const done = request.status === 'COMPLETED'
  const active = isActiveStatus(request.status)
  const fullPage = (
    <Link to={FULL_PAGE[role](request.id)} className="btn btn-primary">
      {role === 'ADMIN'
        ? 'Open full page'
        : active
          ? role === 'CUSTOMER'
            ? 'Track live'
            : 'Open job'
          : 'Open details'}
      <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
    </Link>
  )
  const invoice = done && (
    <LoadingButton variant="outline-primary" loading={busy === 'invoice'} onClick={onInvoice}>
      <i className="bi bi-file-earmark-arrow-down me-1" aria-hidden="true" /> Invoice
    </LoadingButton>
  )

  if (role === 'ADMIN') {
    const cancellable = CANCELLABLE_STATUSES.includes(request.status)
    return (
      <>
        {fullPage}
        {cancellable && (
          <button type="button" className="btn btn-outline-danger" onClick={onCancel}>
            <i className="bi bi-x-octagon me-1" aria-hidden="true" /> Cancel
          </button>
        )}
        {invoice}
        <button
          type="button"
          className="btn btn-outline-secondary"
          onClick={onCopy}
          aria-label="Copy link to this request"
        >
          <i className="bi bi-link-45deg" aria-hidden="true" />
        </button>
      </>
    )
  }

  if (role === 'PROVIDER') {
    return (
      <>
        {fullPage}
        {active && (
          <a
            className="btn btn-outline-primary"
            href={`https://www.google.com/maps/dir/?api=1&destination=${request.lat},${request.lng}`}
            target="_blank"
            rel="noreferrer"
          >
            <i className="bi bi-sign-turn-right me-1" aria-hidden="true" /> Directions
          </a>
        )}
        {invoice}
      </>
    )
  }

  return (
    <>
      {fullPage}
      {invoice}
    </>
  )
}

function DrawerSkeleton() {
  return (
    <div className="d-flex flex-column gap-3" aria-hidden="true">
      <Skeleton height={112} radius={12} />
      <Skeleton height={60} radius={12} />
      <Skeleton height={190} radius={12} />
      <SkeletonText lines={4} />
    </div>
  )
}

// The points of the mini map: the customer, the provider while the job is
// running (the backend sends provider.location only then, and never to the
// provider about themselves), a tow truck's drop-off
function mapMarkers(request, role) {
  if (typeof request.lat !== 'number' || typeof request.lng !== 'number') return []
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
      label: role === 'CUSTOMER' ? request.address : `${request.customer?.name ?? 'Customer'} · ${request.address}`,
    },
  ]
  const at = request.provider?.location
  if (at && typeof at.lat === 'number') {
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
      id: 'dropoff',
      lat: dropOffLat,
      lng: dropOffLng,
      kind: 'business',
      icon: 'bi-flag-fill',
      label: dropOffAddress ?? 'Drop-off',
    })
  }
  return list
}
