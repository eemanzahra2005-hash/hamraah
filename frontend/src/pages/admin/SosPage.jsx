// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/adminApi'
import { getErrorMessage } from '../../api/errors'
import { SOCKET_EVENTS } from '../../api/socket'
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Pagination } from '../../components/Pagination/Pagination'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { useSocket, useSocketEvent } from '../../hooks/useSocket'
import { useToast } from '../../hooks/useToast'
import { formatDateTime, shortId, timeAgo } from '../../utils/format'
import shared from '../customer/Customer.module.scss'
import styles from './Admin.module.scss'
import { useKeyedFetch, useUrlFilters } from './adminHooks'

const OverviewMap = lazy(() => import('../../components/OverviewMap/OverviewMap'))
const PAGE_SIZE = 20
const POLL_MS = 30_000
const NOTE_MAX = 500 // ResolveSosDto.note: @MaxLength(500)
const FILTERS = [
  { value: 'OPEN', label: 'Open' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'ALL', label: 'All' },
]

// Day 11: /admin/sos, the SOS centre.
// - GET /api/admin/sos?status=OPEN|RESOLVED (Day 6, OPEN first)
// - LIVE: the backend sends "sos:new" and "sos:resolved" to the "admins"
//   socket room. A new alert flashes red and a toast appears; the list
//   reloads. A 30 s poll (visible tab only) covers a dropped socket.
// - PATCH /api/admin/sos/:id/resolve { note? } closes it; the customer gets
//   a notification with the note. 409 = another admin resolved it first.
// UI animations: the cards lift on hover / tap, a gradient border runs
// around them and their icon bounces (hm-card-hover, _motion.scss).
export default function SosPage() {
  const toast = useToast()
  const { connected } = useSocket()
  const { get, update, page } = useUrlFilters()
  const filter = FILTERS.some((item) => item.value === get('status')) ? get('status') : 'OPEN'
  const selectedId = get('id')
  const [fresh, setFresh] = useState([]) // ids that arrived live (flash)
  const [resolving, setResolving] = useState(null)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const list = useKeyedFetch(`${filter}|${page}`, (signal) =>
    adminApi.sos({ ...(filter !== 'ALL' && { status: filter }), page, limit: PAGE_SIZE }, signal),
  )
  const { reload } = list
  const shown = list.data ?? list.previous
  const alerts = useMemo(() => shown?.data ?? [], [shown])
  const selected = alerts.find((alert) => alert.id === selectedId) ?? null

  useSocketEvent(SOCKET_EVENTS.SOS_NEW, (alert) => {
    toast.error(`${alert?.customer?.name ?? 'A customer'} pressed SOS.`, 'New SOS')
    if (alert?.id) setFresh((old) => [...old, alert.id])
    reload()
  })
  useSocketEvent(SOCKET_EVENTS.SOS_RESOLVED, reload)

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') reload()
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [reload])

  const markers = useMemo(
    () =>
      alerts.map((alert) => ({
        id: alert.id,
        lat: alert.lat,
        lng: alert.lng,
        kind: alert.status === 'OPEN' ? 'sos' : 'done',
        icon: 'bi-sign-stop-fill',
        label: `${alert.customer.name} · ${formatDateTime(alert.createdAt)}`,
      })),
    [alerts],
  )

  const closeResolve = () => {
    setResolving(null)
    setNote('')
  }

  const resolve = async () => {
    setSaving(true)
    try {
      await adminApi.resolveSos(resolving.id, note.trim())
      toast.success(`${resolving.customer.name} has been told.`, 'SOS resolved')
      closeResolve()
    } catch (error) {
      toast.error(getErrorMessage(error), 'Could not resolve')
    } finally {
      setSaving(false)
      reload()
    }
  }

  return (
    <div className={shared.page}>
      <PageHeader
        title="SOS centre"
        subtitle="Customers who pressed SOS. Call them, check the map, then mark the alert resolved."
        actions={
          <span className="small text-muted-hm d-inline-flex align-items-center gap-2" role="status">
            <span className={`${styles.liveDot} ${connected ? styles.liveDotOn : ''}`} aria-hidden="true" />
            {connected ? 'Live' : 'Reconnecting… (checking every 30 s)'}
          </span>
        }
      />

      <div className={shared.pills} role="group" aria-label="SOS status">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`${shared.pill} ${filter === item.value ? shared.pillActive : ''}`}
            aria-pressed={filter === item.value}
            onClick={() => update({ status: item.value === 'OPEN' ? '' : item.value, id: '' })}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className={styles.split}>
        <div>
          {list.error && !shown ? (
            <div className="card">
              <EmptyState
                tone="danger"
                icon="bi-exclamation-triangle"
                title="Could not load the SOS alerts"
                message={list.error}
                action={
                  <button type="button" className="btn btn-outline-primary" onClick={reload}>
                    Try again
                  </button>
                }
              />
            </div>
          ) : !shown ? (
            <div className="card card-body">
              <SkeletonText lines={6} />
            </div>
          ) : alerts.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={filter === 'OPEN' ? 'bi-shield-check' : 'bi-inbox'}
                title={filter === 'OPEN' ? 'No open SOS' : 'No alerts'}
                message={
                  filter === 'OPEN' ? 'Everyone is safe. New alerts appear here at once.' : 'Nothing in this list yet.'
                }
              />
            </div>
          ) : (
            <div className="d-flex flex-column gap-2" aria-live="polite">
              {alerts.map((alert) => (
                <article
                  key={alert.id}
                  className={`card hm-card-hover ${styles.sosCard} ${alert.status === 'RESOLVED' ? styles.sosResolved : ''} ${
                    fresh.includes(alert.id) ? styles.newFlash : ''
                  } ${alert.id === selectedId ? styles.listButtonActive : ''}`}
                >
                  <button
                    type="button"
                    className={styles.listButton}
                    onClick={() => update({ id: alert.id, page })}
                    aria-current={alert.id === selectedId ? 'true' : undefined}
                  >
                    <i
                      className={`bi ${alert.status === 'OPEN' ? 'bi-sign-stop-fill text-danger' : 'bi-check-circle-fill text-success'} fs-4`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-grow-1">
                      <span className="d-block fw-semibold text-truncate">{alert.customer.name}</span>
                      <span className="d-block small text-muted-hm text-truncate">
                        {alert.message || 'No message'} · {timeAgo(alert.createdAt)}
                      </span>
                    </span>
                    <span
                      className={`badge rounded-pill ${alert.status === 'OPEN' ? 'text-bg-danger' : 'bg-secondary-subtle text-secondary-emphasis'}`}
                    >
                      {alert.status === 'OPEN' ? 'Open' : 'Resolved'}
                    </span>
                  </button>
                </article>
              ))}
            </div>
          )}
          <Pagination
            meta={shown?.meta}
            page={page}
            onPage={(next) => update({ page: next })}
            disabled={list.loading}
            noun="alerts"
          />
        </div>

        <div className={`${styles.sticky} d-flex flex-column gap-3`}>
          <section className="card overflow-hidden">
            <Suspense fallback={<Skeleton height={320} />}>
              <OverviewMap
                markers={markers}
                selectedId={selectedId || undefined}
                onSelect={(id) => update({ id, page })}
                fitKey={`${filter}|${page}|${alerts.length > 0}`}
                height={320}
                label="Map of SOS alerts"
              />
            </Suspense>
          </section>

          {selected ? (
            <section
              className={`card card-body ${styles.sosCard} ${selected.status === 'RESOLVED' ? styles.sosResolved : ''}`}
            >
              <div className="d-flex justify-content-between gap-2 mb-3">
                <h2 className="h6 mb-0">SOS from {selected.customer.name}</h2>
                <span className="small text-muted-hm text-nowrap">{formatDateTime(selected.createdAt)}</span>
              </div>
              <dl className={styles.facts}>
                <div>
                  <dt>Phone</dt>
                  <dd>
                    <a href={`tel:${selected.customer.phone}`}>
                      <i className="bi bi-telephone-fill me-1" aria-hidden="true" />
                      {selected.customer.phone}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt>Location</dt>
                  <dd>
                    <a href={selected.mapsUrl} target="_blank" rel="noopener noreferrer">
                      Google Maps <i className="bi bi-box-arrow-up-right" aria-hidden="true" />
                    </a>
                  </dd>
                </div>
                <div className={styles.factWide}>
                  <dt>Message</dt>
                  <dd>{selected.message || 'No message'}</dd>
                </div>
                {selected.requestId && (
                  <div>
                    <dt>Request</dt>
                    <dd>
                      <Link to={`/admin/requests/${selected.requestId}`}>{shortId(selected.requestId)}</Link>
                    </dd>
                  </div>
                )}
                {selected.status === 'RESOLVED' && (
                  <div className={styles.factWide}>
                    <dt>Resolved</dt>
                    <dd>
                      {formatDateTime(selected.resolvedAt)} by {selected.resolvedBy?.name ?? 'an admin'}
                      {selected.resolutionNote && ` · ${selected.resolutionNote}`}
                    </dd>
                  </div>
                )}
              </dl>
              {selected.status === 'OPEN' && (
                <button
                  type="button"
                  className="btn btn-success mt-3 align-self-start"
                  onClick={() => setResolving(selected)}
                >
                  <i className="bi bi-check2-circle me-1" aria-hidden="true" /> Mark resolved
                </button>
              )}
            </section>
          ) : (
            <div className="card">
              <EmptyState
                compact
                icon="bi-hand-index"
                title="Pick an alert"
                message="Its phone number, message and request appear here."
              />
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        show={Boolean(resolving)}
        title={`Resolve the SOS from ${resolving?.customer.name ?? ''}?`}
        message="Only after you have spoken to them or sent help. They get a notification with your note."
        icon="bi-check2-circle"
        variant="success"
        confirmLabel="Resolve"
        loading={saving}
        onConfirm={resolve}
        onCancel={closeResolve}
      >
        <label htmlFor="sos-note" className="form-label fw-semibold small">
          Note (optional)
        </label>
        <textarea
          id="sos-note"
          className="form-control"
          rows={3}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={NOTE_MAX}
          placeholder="e.g. Called the customer; a 1122 ambulance reached them"
        />
      </ConfirmModal>
    </div>
  )
}
