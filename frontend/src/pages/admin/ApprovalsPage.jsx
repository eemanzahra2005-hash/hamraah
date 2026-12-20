// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { adminApi } from '../../api/adminApi'
import { getErrorMessage } from '../../api/errors'
import { Avatar } from '../../components/Avatar/Avatar'
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal'
import { DataTable, RowLink } from '../../components/DataTable/DataTable'
import { DocumentThumb, DocumentViewer } from '../../components/DocumentViewer/DocumentViewer'
import { Drawer, DrawerFacts, DrawerSection } from '../../components/Drawer/Drawer'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { FilterChips } from '../../components/FilterChips/FilterChips'
import { ListToolbar, ListToolbarRow } from '../../components/ListToolbar/ListToolbar'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Pagination } from '../../components/Pagination/Pagination'
import { RelativeTime } from '../../components/RelativeTime/RelativeTime'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { APPROVAL_INFO, DOCUMENT_SLOTS } from '../../config/providerDocuments'
import { useKeyedFetch } from '../../hooks/useKeyedFetch'
import { useListPage, useSelectedRow } from '../../hooks/useListPage'
import { useToast } from '../../hooks/useToast'
import { formatDateTime, humanize } from '../../utils/format'
import styles from './Admin.module.scss'

const TABS = [
  { value: 'partners', label: 'Businesses', icon: 'bi-shop' },
  { value: 'providers', label: 'Providers', icon: 'bi-person-badge' },
]
// ?status= is empty for the default (Pending); "ALL" sends no status.
// The counts come from the API (by verificationStatus).
const STATUS_CHIPS = [
  { value: '', label: 'Pending', countKey: 'PENDING', dot: 'warning' },
  { value: 'REJECTED', label: 'Rejected', dot: 'danger' },
  { value: 'APPROVED', label: 'Approved', dot: 'success' },
  { value: 'ALL', label: 'All', countKey: 'all' },
]
const REASON_MAX = 500 // backend VerifyDto @MaxLength(500)

// tab + status are page filters; the API gets the right list and status
function fetchQueue({ tab, status, ...params }, signal, options) {
  const verification = status === 'ALL' ? undefined : status || 'PENDING'
  const query = { ...params, ...(verification && { status: verification }) }
  return tab === 'providers' ? adminApi.providers(query, signal, options) : adminApi.partners(query, signal, options)
}

// Pending = yellow (#CA8A04, Bootstrap "warning" in our theme), never orange
function ApprovalBadge({ status }) {
  const info = APPROVAL_INFO[status] ?? APPROVAL_INFO.PENDING
  return (
    <span className={`badge rounded-pill text-bg-${info.tone}`}>
      <i className={`bi ${info.icon} me-1`} aria-hidden="true" />
      {info.label}
    </span>
  )
}

// Day 11: /admin/approvals, the approval queue.
//   GET /api/admin/partners?status=   GET /api/admin/providers?status=
//   PATCH /api/admin/{partners|providers}/:id/verify { status, reason? }
// Rejecting NEEDS a reason (the backend answers 400 without one): the
// applicant sees it and can re-submit.
// UI round "professional tables": the queue is a table with status chips
// (counts from the API), and a click opens the application in the side
// drawer (?id=): facts, documents (click to zoom) and Approve / Reject.
export default function ApprovalsPage() {
  const toast = useToast()
  const list = useListPage({ filters: ['tab', 'status'], fetch: fetchQueue })
  const tab = list.values.tab === 'providers' ? 'providers' : 'partners'
  const status = list.values.status
  const selected = useSelectedRow(list)
  const [viewer, setViewer] = useState(null) // { url, title }
  const [decision, setDecision] = useState(null) // { item, status: APPROVED | REJECTED }
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  const stats = useKeyedFetch('stats', (signal, options) => adminApi.stats(signal, options))
  const pending = (stats.data ?? stats.previous)?.pendingApprovals

  const decide = async () => {
    if (!decision) return
    setSaving(true)
    try {
      const body = { status: decision.status, ...(decision.status === 'REJECTED' && { reason: reason.trim() }) }
      if (tab === 'partners') await adminApi.verifyPartner(decision.item.id, body)
      else await adminApi.verifyProvider(decision.item.id, body)
      toast.success(`${nameOf(tab, decision.item)} ${decision.status === 'APPROVED' ? 'approved' : 'rejected'}.`)
      setDecision(null)
      setReason('')
      list.closeDrawer()
      list.list.refresh()
      stats.refresh()
    } catch (error) {
      // e.g. 400 "...petrol pump ... is not approved yet" for a fuel rider
      toast.error(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const columns =
    tab === 'partners'
      ? [
          {
            key: 'business',
            label: 'Business',
            skeleton: 'media',
            card: 'title',
            render: (row) => (
              <div className="d-flex align-items-center gap-2 min-w-0">
                <Avatar name={row.businessName} icon={row.type === 'WORKSHOP' ? 'bi-tools' : 'bi-fuel-pump-fill'} />
                <div className="min-w-0">
                  <RowLink to={list.hrefFor(row.id)} className="d-block text-truncate">
                    {row.businessName}
                  </RowLink>
                  <div className="small text-muted-hm text-truncate">
                    {humanize(row.type)} · {row.area}
                  </div>
                </div>
              </div>
            ),
          },
          {
            key: 'owner',
            label: 'Owner',
            hideBelow: 'lg',
            render: (row) => <PersonCell name={row.owner?.name} />,
          },
          {
            key: 'docs',
            label: 'Documents',
            hideBelow: 'xl',
            render: (row) => <DocsCount missing={row.documentUrl ? 0 : 1} />,
          },
          {
            key: 'status',
            label: 'Status',
            skeleton: 'badge',
            card: 'aside',
            render: (row) => <ApprovalBadge status={row.verificationStatus} />,
          },
          { key: 'applied', label: 'Applied', hideBelow: 'md', render: (row) => <RelativeTime iso={row.createdAt} /> },
        ]
      : [
          {
            key: 'provider',
            label: 'Provider',
            skeleton: 'media',
            card: 'title',
            render: (row) => (
              <div className="d-flex align-items-center gap-2 min-w-0">
                <Avatar name={row.user?.name} />
                <div className="min-w-0">
                  <RowLink to={list.hrefFor(row.id)} className="d-block text-truncate">
                    {row.user?.name ?? 'Provider'}
                  </RowLink>
                  <div className="small text-muted-hm text-truncate">
                    {row.services.map((service) => service.name).join(', ')}
                  </div>
                </div>
              </div>
            ),
          },
          {
            key: 'works',
            label: 'Works for',
            hideBelow: 'lg',
            render: (row) => row.partner?.businessName ?? <span className="text-muted-hm">Independent</span>,
          },
          {
            key: 'docs',
            label: 'Documents',
            hideBelow: 'xl',
            render: (row) => <DocsCount missing={providerDocuments(row).filter((doc) => !doc.url).length} />,
          },
          {
            key: 'status',
            label: 'Status',
            skeleton: 'badge',
            card: 'aside',
            render: (row) => <ApprovalBadge status={row.verificationStatus} />,
          },
          { key: 'applied', label: 'Applied', hideBelow: 'md', render: (row) => <RelativeTime iso={row.createdAt} /> },
        ]

  const item = selected.row
  const noun = tab === 'partners' ? 'businesses' : 'providers'

  return (
    <div className={styles.listPage}>
      <PageHeader
        title="Approvals"
        subtitle="Check each petrol pump, workshop and provider before they can work. Rejected applicants see your reason."
      />

      {/* UI animations: tabs with a sliding underline (.hm-tabs in _motion.scss).
          React only tells the CSS which tab is active and how many there are. */}
      <div
        className="hm-tabs align-self-start"
        role="tablist"
        aria-label="Kind of application"
        style={{ '--hm-tab-index': TABS.findIndex((entry) => entry.value === tab), '--hm-tab-count': TABS.length }}
      >
        {TABS.map((entry) => {
          const count = entry.value === 'partners' ? pending?.partners : pending?.providers
          return (
            <button
              key={entry.value}
              type="button"
              role="tab"
              aria-selected={tab === entry.value}
              className="hm-tab"
              onClick={() => list.update({ tab: entry.value === 'partners' ? '' : entry.value, id: '', page: '' })}
            >
              <i className={`bi ${entry.icon}`} aria-hidden="true" />
              {entry.label}
              {count > 0 && <span className="badge text-bg-warning ms-1">{count}</span>}
            </button>
          )
        })}
      </div>

      <ListToolbar label="Filter applications">
        <ListToolbarRow scroll>
          <FilterChips
            label="Filter by status"
            options={STATUS_CHIPS}
            value={status}
            onChange={(value) => list.update({ status: value })}
            counts={list.counts}
          />
        </ListToolbarRow>
      </ListToolbar>

      <DataTable
        caption={tab === 'partners' ? 'Business applications' : 'Provider applications'}
        openLabel="Select a row to check the application"
        columns={columns}
        rows={list.rows}
        onOpen={(row) => list.openRow(row.id)}
        selectedId={list.selectedId}
        loading={list.loading}
        busy={list.busy}
        bodyKey={list.bodyKey}
        skeletonRows={Math.min(list.limit, 10)}
        empty={
          list.list.error ? (
            <EmptyState
              tone="danger"
              icon="bi-wifi-off"
              title="Could not load the queue"
              message={list.list.error}
              action={
                <button type="button" className="btn btn-outline-primary" onClick={list.list.reload}>
                  Try again
                </button>
              }
            />
          ) : (
            <EmptyState
              icon="bi-patch-check"
              title={!status ? 'Nothing waiting' : 'No applications here'}
              message={!status ? 'Every application has been decided. New ones appear here.' : 'Try another status.'}
            />
          )
        }
      />

      <Pagination
        meta={list.meta}
        page={list.page}
        onPage={(page) => list.update({ page })}
        disabled={list.busy}
        noun={noun}
        pageSize={list.limit}
        onPageSize={list.setLimit}
      />

      <Drawer
        open={selected.open}
        onClose={list.closeDrawer}
        size="lg"
        title={item ? nameOf(tab, item) : 'Application'}
        subtitle={
          item &&
          (tab === 'partners'
            ? `${humanize(item.type)} · ${item.area}`
            : item.services.map((service) => service.name).join(', '))
        }
        media={
          item ? (
            tab === 'partners' ? (
              <Avatar
                name={item.businessName}
                size="lg"
                icon={item.type === 'WORKSHOP' ? 'bi-tools' : 'bi-fuel-pump-fill'}
              />
            ) : (
              <Avatar name={item.user?.name} size="lg" />
            )
          ) : (
            <Skeleton circle width={48} height={48} />
          )
        }
        badge={item && <ApprovalBadge status={item.verificationStatus} />}
        footer={
          item && (
            <>
              {item.verificationStatus !== 'APPROVED' && (
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={() => {
                    setReason('')
                    setDecision({ item, status: 'APPROVED' })
                  }}
                >
                  <i className="bi bi-check-lg me-1" aria-hidden="true" /> Approve
                </button>
              )}
              {item.verificationStatus !== 'REJECTED' && (
                <button
                  type="button"
                  className="btn btn-outline-danger"
                  onClick={() => {
                    setReason('')
                    setDecision({ item, status: 'REJECTED' })
                  }}
                >
                  <i className="bi bi-x-lg me-1" aria-hidden="true" />
                  {item.verificationStatus === 'APPROVED' ? 'Revoke approval' : 'Reject'}
                </button>
              )}
            </>
          )
        }
      >
        {selected.missing ? (
          <EmptyState
            compact
            icon="bi-search"
            title="Not in this list"
            message="This application is not on this page or under this status. Pick another status or page."
          />
        ) : !item ? (
          <SkeletonText lines={8} />
        ) : (
          <Application tab={tab} item={item} onView={(url, title) => setViewer({ url, title })} />
        )}
      </Drawer>

      <DocumentViewer
        show={Boolean(viewer)}
        url={viewer?.url}
        title={viewer?.title ?? ''}
        onClose={() => setViewer(null)}
      />

      <ConfirmModal
        show={Boolean(decision)}
        title={
          decision?.status === 'APPROVED'
            ? `Approve ${decision ? nameOf(tab, decision.item) : ''}?`
            : `Reject ${decision ? nameOf(tab, decision.item) : ''}?`
        }
        message={
          decision?.status === 'APPROVED'
            ? tab === 'partners'
              ? 'The business appears on the customer map and its riders or mechanics can be approved.'
              : 'The provider can go online and receive job offers at once.'
            : 'They will see your reason and can fix it and apply again. Their providers go offline.'
        }
        icon={decision?.status === 'APPROVED' ? 'bi-patch-check-fill' : 'bi-x-octagon-fill'}
        variant={decision?.status === 'APPROVED' ? 'success' : 'danger'}
        confirmLabel={decision?.status === 'APPROVED' ? 'Approve' : 'Reject'}
        loading={saving}
        confirmDisabled={decision?.status === 'REJECTED' && reason.trim().length < 3}
        onConfirm={decide}
        onCancel={() => setDecision(null)}
      >
        {decision?.status === 'REJECTED' && (
          <div>
            <label htmlFor="reject-reason" className="form-label fw-semibold">
              Reason (shown to the applicant)
            </label>
            <textarea
              id="reject-reason"
              className="form-control"
              rows={3}
              maxLength={REASON_MAX}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. The CNIC picture is blurred. Please upload a clear photo."
              required
            />
            <div className="form-text">
              {reason.trim().length < 3 ? 'At least 3 characters.' : `${REASON_MAX - reason.length} characters left.`}
            </div>
          </div>
        )}
      </ConfirmModal>
    </div>
  )
}

const nameOf = (tab, item) => (tab === 'partners' ? item.businessName : (item.user?.name ?? 'Provider'))

function providerDocuments(item) {
  return [
    ...DOCUMENT_SLOTS.map((slot) => ({ key: slot.type, label: slot.label, url: item.documents?.[slot.type] })),
    // Day 3 single document (older accounts), if any
    ...(item.documentUrl ? [{ key: 'legacy', label: 'Document', url: item.documentUrl }] : []),
  ]
}

function PersonCell({ name }) {
  if (!name) return <span className="text-muted-hm">—</span>
  return (
    <span className="d-inline-flex align-items-center gap-2 min-w-0">
      <Avatar name={name} size="sm" />
      <span className="text-truncate">{name}</span>
    </span>
  )
}

function DocsCount({ missing }) {
  return missing > 0 ? (
    <span className="badge text-bg-warning">{missing} missing</span>
  ) : (
    <span className="text-success small">
      <i className="bi bi-check-circle-fill me-1" aria-hidden="true" />
      Complete
    </span>
  )
}

// The drawer's content: who they are and their documents
function Application({ tab, item, onView }) {
  const isPartner = tab === 'partners'
  const documents = isPartner
    ? [{ key: 'doc', label: 'Business licence', url: item.documentUrl }]
    : providerDocuments(item)
  const missing = documents.filter((doc) => !doc.url).length
  const pumpNotApproved =
    !isPartner &&
    item.services?.some((service) => service.code === 'FUEL') &&
    item.partner?.verificationStatus !== 'APPROVED'

  return (
    <>
      {item.verificationStatus === 'REJECTED' && item.rejectionReason && (
        <div className="alert alert-danger mb-0 small">
          <strong>Rejected:</strong> {item.rejectionReason}
        </div>
      )}

      <DrawerFacts
        items={
          isPartner
            ? [
                { label: 'Type', value: humanize(item.type) },
                { label: 'Area', value: item.area },
                { label: 'Address', value: item.address, wide: true },
                { label: 'Business phone', value: item.phone },
                { label: 'Riders / mechanics', value: String(item.providerIds?.length ?? 0) },
                {
                  label: 'Services offered',
                  value: item.services?.length ? item.services.map((service) => service.name).join(', ') : 'Not set',
                  wide: true,
                },
                { label: 'Owner', value: item.owner?.name },
                { label: 'Owner contact', value: [item.owner?.phone, item.owner?.email].filter(Boolean).join(' · ') },
                { label: 'Location', value: `${item.lat.toFixed(4)}, ${item.lng.toFixed(4)}` },
                { label: 'Applied', value: formatDateTime(item.createdAt) },
                item.verifiedAt && {
                  label: 'Decided',
                  value: `${formatDateTime(item.verifiedAt)} by ${item.verifiedBy?.name ?? 'an admin'}`,
                  wide: true,
                },
              ]
            : [
                { label: 'CNIC', value: item.cnicNumber },
                { label: 'Phone', value: item.user?.phone },
                { label: 'Email', value: item.user?.email, wide: true },
                { label: 'Services', value: item.services.map((service) => service.name).join(', '), wide: true },
                {
                  label: 'Vehicle',
                  value: `${humanize(item.vehicleType)}${item.vehicleNumber ? ` · ${item.vehicleNumber}` : ''}${item.vehicleModel ? ` · ${item.vehicleModel}` : ''}`,
                },
                { label: 'City', value: item.user?.city },
                {
                  label: 'Works for',
                  value: item.partner
                    ? `${item.partner.businessName} (${humanize(item.partner.verificationStatus)})`
                    : 'Independent',
                  wide: true,
                },
                { label: 'Applied', value: formatDateTime(item.createdAt) },
                item.verifiedAt && {
                  label: 'Decided',
                  value: `${formatDateTime(item.verifiedAt)} by ${item.verifiedBy?.name ?? 'an admin'}`,
                  wide: true,
                },
              ]
        }
      />

      <DrawerSection
        title="Documents"
        icon="bi-file-earmark-check"
        actions={missing > 0 && <span className="badge text-bg-warning">{missing} missing</span>}
      >
        <div className={styles.docs}>
          {documents.map((doc) => (
            <DocumentThumb
              key={doc.key}
              url={doc.url}
              label={doc.label}
              onOpen={() => onView(doc.url, `${nameOf(tab, item)}: ${doc.label}`)}
            />
          ))}
        </div>
      </DrawerSection>

      {pumpNotApproved && (
        <div className="alert alert-warning small mb-0">
          <i className="bi bi-info-circle me-1" aria-hidden="true" />
          This fuel rider&apos;s petrol pump is not approved yet. Approve the pump first (the server refuses otherwise).
        </div>
      )}
    </>
  )
}
