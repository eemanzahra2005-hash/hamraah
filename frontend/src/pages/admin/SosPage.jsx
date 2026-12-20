// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/adminApi'
import { getErrorMessage } from '../../api/errors'
import { SOCKET_EVENTS } from '../../api/socket'
import { Avatar } from '../../components/Avatar/Avatar'
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal'
import { DataTable, RowLink } from '../../components/DataTable/DataTable'
import { Drawer, DrawerFacts, DrawerSection } from '../../components/Drawer/Drawer'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { FilterChips } from '../../components/FilterChips/FilterChips'
import { ListToolbar, ListToolbarRow } from '../../components/ListToolbar/ListToolbar'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Pagination } from '../../components/Pagination/Pagination'
import { RelativeTime } from '../../components/RelativeTime/RelativeTime'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { useListPage, useSelectedRow } from '../../hooks/useListPage'
import { useSocket, useSocketEvent } from '../../hooks/useSocket'
import { useToast } from '../../hooks/useToast'
import { formatDateTime, shortId } from '../../utils/format'
import styles from './Admin.module.scss'

const OverviewMap = lazy(() => import('../../components/OverviewMap/OverviewMap'))
const POLL_MS = 30_000
const NOTE_MAX = 500 // ResolveSosDto.note: @MaxLength(500)
// ?status= is empty for the default (Open); "ALL" sends no status.
// The counts come from GET /api/admin/sos (by status).
const STATUS_CHIPS = [
  { value: '', label: 'Open', countKey: 'OPEN', dot: 'danger' },
  { value: 'RESOLVED', label: 'Resolved', dot: 'success' },
  { value: 'ALL', label: 'All', countKey: 'all' },
]

function fetchSos({ status, ...params }, signal, options) {
  const wanted = status === 'ALL' ? undefined : status || 'OPEN'
  return adminApi.sos({ ...params, ...(wanted && { status: wanted }) }, signal, options)
}

// Day 11: /admin/sos, the SOS centre.
// - GET /api/admin/sos?status=OPEN|RESOLVED (Day 6, OPEN first)
// - LIVE: the backend sends "sos:new" and "sos:resolved" to the "admins"
//   socket room. A toast appears, and the new alert slides in at the top of
//   the table with a red flash. A 30 s SILENT poll (visible tab only, no
//   progress bar) covers a dropped socket.
// - PATCH /api/admin/sos/:id/resolve { note? } closes it; the customer gets
//   a notification with the note. 409 = another admin resolved it first.
// UI round "professional tables": the map on top, the alerts as a table
// (cards on a phone) and the alert in a side drawer (?id=) with Call,
// Google Maps and Mark resolved. Clicking a marker opens its drawer too.
export default function SosPage() {
  const toast = useToast()
  const { connected } = useSocket()
  const list = useListPage({ filters: ['status'], fetch: fetchSos })
  const selected = useSelectedRow(list)
  const { refreshSoon } = list
  const [resolving, setResolving] = useState(null)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  useSocketEvent(SOCKET_EVENTS.SOS_NEW, (alert) => {
    toast.error(`${alert?.customer?.name ?? 'A customer'} pressed SOS.`, 'New SOS')
    refreshSoon()
  })
  useSocketEvent(SOCKET_EVENTS.SOS_RESOLVED, refreshSoon)

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refreshSoon()
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [refreshSoon])

  const alerts = list.rows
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
      list.list.refresh()
    }
  }

  const columns = [
    {
      key: 'customer',
      label: 'Customer',
      skeleton: 'media',
      card: 'title',
      render: (alert) => (
        <div className="d-flex align-items-center gap-2 min-w-0">
          <Avatar name={alert.customer.name} />
          <div className="min-w-0">
            <RowLink to={list.hrefFor(alert.id)} className="d-block text-truncate">
              {alert.customer.name}
            </RowLink>
            <div className="small text-muted-hm text-truncate">{alert.message || 'No message'}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'phone',
      label: 'Phone',
      hideBelow: 'lg',
      render: (alert) => (
        // the visible number IS the name of the link (the column says "Phone")
        <a href={`tel:${alert.customer.phone}`} className="text-nowrap">
          <i className="bi bi-telephone-fill me-1" aria-hidden="true" />
          {alert.customer.phone}
        </a>
      ),
    },
    {
      key: 'request',
      label: 'Request',
      hideBelow: 'xl',
      render: (alert) =>
        alert.requestId ? (
          <span className="font-monospace small">{shortId(alert.requestId)}</span>
        ) : (
          <span className="text-muted-hm">—</span>
        ),
    },
    {
      key: 'status',
      label: 'Status',
      skeleton: 'badge',
      card: 'aside',
      render: (alert) => <SosBadge status={alert.status} />,
    },
    { key: 'raised', label: 'Raised', hideBelow: 'md', render: (alert) => <RelativeTime iso={alert.createdAt} /> },
  ]

  const status = list.values.status
  const alert = selected.row

  return (
    <div className={styles.listPage}>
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

      <section className="card overflow-hidden">
        <Suspense fallback={<Skeleton height={260} />}>
          <OverviewMap
            markers={markers}
            selectedId={list.selectedId || undefined}
            onSelect={(id) => list.openRow(id)}
            fitKey={`${status}|${list.page}|${alerts.length > 0}`}
            height={260}
            label="Map of SOS alerts"
          />
        </Suspense>
      </section>

      <ListToolbar label="Filter SOS alerts">
        <ListToolbarRow scroll>
          <FilterChips
            label="SOS status"
            options={STATUS_CHIPS}
            value={status}
            onChange={(value) => list.update({ status: value })}
            counts={list.counts}
          />
        </ListToolbarRow>
      </ListToolbar>

      <DataTable
        caption="SOS alerts"
        openLabel="Select a row to see the alert"
        columns={columns}
        rows={alerts}
        onOpen={(row) => list.openRow(row.id)}
        selectedId={list.selectedId}
        freshIds={list.freshIds}
        loading={list.loading}
        busy={list.busy}
        bodyKey={list.bodyKey}
        skeletonRows={Math.min(list.limit, 8)}
        empty={
          list.list.error ? (
            <EmptyState
              tone="danger"
              icon="bi-exclamation-triangle"
              title="Could not load the SOS alerts"
              message={list.list.error}
              action={
                <button type="button" className="btn btn-outline-primary" onClick={list.list.reload}>
                  Try again
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={!status ? 'bi-shield-check' : 'bi-inbox'}
              title={!status ? 'No open SOS' : 'No alerts'}
              message={!status ? 'Everyone is safe. New alerts appear here at once.' : 'Nothing in this list yet.'}
            />
          )
        }
      />

      <Pagination
        meta={list.meta}
        page={list.page}
        onPage={(page) => list.update({ page })}
        disabled={list.busy}
        noun="alerts"
        pageSize={list.limit}
        onPageSize={list.setLimit}
      />

      <Drawer
        open={selected.open}
        onClose={list.closeDrawer}
        title={alert ? `SOS from ${alert.customer.name}` : 'SOS'}
        subtitle={alert && <RelativeTime iso={alert.createdAt} />}
        media={alert ? <Avatar name={alert.customer.name} size="lg" icon="bi-sign-stop-fill" /> : null}
        badge={alert && <SosBadge status={alert.status} />}
        footer={
          alert && (
            <>
              <a href={`tel:${alert.customer.phone}`} className="btn btn-primary">
                <i className="bi bi-telephone-fill me-1" aria-hidden="true" /> Call
              </a>
              {alert.status === 'OPEN' && (
                <button type="button" className="btn btn-success" onClick={() => setResolving(alert)}>
                  <i className="bi bi-check2-circle me-1" aria-hidden="true" /> Mark resolved
                </button>
              )}
              <a href={alert.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline-primary">
                Google Maps <i className="bi bi-box-arrow-up-right ms-1" aria-hidden="true" />
              </a>
            </>
          )
        }
      >
        {selected.missing ? (
          <EmptyState
            compact
            icon="bi-search"
            title="Not in this list"
            message="This alert is not on this page or under this status."
          />
        ) : !alert ? (
          <SkeletonText lines={6} />
        ) : (
          <>
            <DrawerFacts
              items={[
                { label: 'Phone', value: <a href={`tel:${alert.customer.phone}`}>{alert.customer.phone}</a> },
                { label: 'Raised', value: formatDateTime(alert.createdAt) },
                { label: 'Message', value: alert.message || 'No message', wide: true },
                alert.requestId && {
                  label: 'Request',
                  value: (
                    <Link to={`/admin/requests?id=${alert.requestId}`} state={{ hmDrawer: true }}>
                      {shortId(alert.requestId)}
                    </Link>
                  ),
                },
                alert.status === 'RESOLVED' && {
                  label: 'Resolved',
                  value: `${formatDateTime(alert.resolvedAt)} by ${alert.resolvedBy?.name ?? 'an admin'}${alert.resolutionNote ? ` · ${alert.resolutionNote}` : ''}`,
                  wide: true,
                },
              ]}
            />
            <DrawerSection title="Location" icon="bi-geo-alt">
              <Suspense fallback={<Skeleton height={190} radius={12} />}>
                <OverviewMap
                  markers={[
                    {
                      id: alert.id,
                      lat: alert.lat,
                      lng: alert.lng,
                      kind: alert.status === 'OPEN' ? 'sos' : 'done',
                      icon: 'bi-sign-stop-fill',
                      label: alert.customer.name,
                    },
                  ]}
                  fitKey={alert.id}
                  height={190}
                  label={`Map of the SOS from ${alert.customer.name}`}
                />
              </Suspense>
            </DrawerSection>
          </>
        )}
      </Drawer>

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

// OPEN: red, with a ring that keeps pulsing (urgent); RESOLVED: calm grey
function SosBadge({ status }) {
  return status === 'OPEN' ? (
    <span className={`badge rounded-pill text-bg-danger ${styles.sosOpen}`}>
      <span className={styles.sosPulse} aria-hidden="true" />
      Open
    </span>
  ) : (
    <span className="badge rounded-pill bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle">
      Resolved
    </span>
  )
}
