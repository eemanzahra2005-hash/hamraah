// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { adminApi } from '../../api/adminApi'
import { getErrorMessage } from '../../api/errors'
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal'
import { DocumentThumb, DocumentViewer } from '../../components/DocumentViewer/DocumentViewer'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Pagination } from '../../components/Pagination/Pagination'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { APPROVAL_INFO, DOCUMENT_SLOTS } from '../../config/providerDocuments'
import { useToast } from '../../hooks/useToast'
import { formatDateTime, humanize, initials, timeAgo } from '../../utils/format'
import shared from '../customer/Customer.module.scss'
import styles from './Admin.module.scss'
import { useKeyedFetch, useUrlFilters } from './adminHooks'

const PAGE_SIZE = 10
const TABS = [
  { value: 'partners', label: 'Businesses', icon: 'bi-shop' },
  { value: 'providers', label: 'Providers', icon: 'bi-person-badge' },
]
const STATUS_FILTERS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'ALL', label: 'All' },
]
const REASON_MAX = 500 // backend VerifyDto @MaxLength(500)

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
// The list is on the left, the selected application on the right with its
// documents (click to zoom). Rejecting NEEDS a reason (the backend answers
// 400 without one): the applicant sees it and can re-submit.
export default function ApprovalsPage() {
  const toast = useToast()
  const { get, update, page } = useUrlFilters()
  const tab = get('tab') === 'providers' ? 'providers' : 'partners'
  const status = STATUS_FILTERS.some((filter) => filter.value === get('status')) ? get('status') : 'PENDING'
  const [selectedId, setSelectedId] = useState(null)
  const [viewer, setViewer] = useState(null) // { url, title }
  const [decision, setDecision] = useState(null) // { item, status: APPROVED | REJECTED }
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  const list = useKeyedFetch(`${tab}|${status}|${page}`, (signal) => {
    const params = { page, limit: PAGE_SIZE, ...(status !== 'ALL' && { status }) }
    return tab === 'partners' ? adminApi.partners(params, signal) : adminApi.providers(params, signal)
  })
  const stats = useKeyedFetch('stats', (signal) => adminApi.stats(signal))
  const pending = (stats.data ?? stats.previous)?.pendingApprovals

  const rows = list.data?.data ?? []
  const selected = rows.find((row) => row.id === selectedId) ?? rows[0] ?? null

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
      setSelectedId(null)
      list.reload()
      stats.reload()
    } catch (error) {
      // e.g. 400 "...petrol pump ... is not approved yet" for a fuel rider
      toast.error(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={shared.page}>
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
        style={{ '--hm-tab-index': TABS.findIndex((item) => item.value === tab), '--hm-tab-count': TABS.length }}
      >
        {TABS.map((item) => {
          const count = item.value === 'partners' ? pending?.partners : pending?.providers
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={tab === item.value}
              className="hm-tab"
              onClick={() => {
                setSelectedId(null)
                update({ tab: item.value === 'partners' ? '' : item.value })
              }}
            >
              <i className={`bi ${item.icon}`} aria-hidden="true" />
              {item.label}
              {count > 0 && <span className="badge text-bg-warning ms-1">{count}</span>}
            </button>
          )
        })}
      </div>

      <div className={shared.pills} role="group" aria-label="Filter by status">
        {STATUS_FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            className={`${shared.pill} ${status === filter.value ? shared.pillActive : ''}`}
            aria-pressed={status === filter.value}
            onClick={() => {
              setSelectedId(null)
              update({ status: filter.value === 'PENDING' ? '' : filter.value })
            }}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className={styles.split}>
        {/* ---------- The queue ---------- */}
        <div className="d-flex flex-column gap-3">
          <div className="card overflow-hidden" aria-busy={list.loading}>
            {list.error ? (
              <EmptyState
                tone="danger"
                icon="bi-wifi-off"
                title="Could not load the queue"
                message={list.error}
                action={
                  <button type="button" className="btn btn-outline-primary" onClick={list.reload}>
                    Try again
                  </button>
                }
              />
            ) : list.loading && rows.length === 0 ? (
              <ListSkeleton />
            ) : rows.length === 0 ? (
              <EmptyState
                icon="bi-patch-check"
                title={status === 'PENDING' ? 'Nothing waiting' : 'No applications here'}
                message={
                  status === 'PENDING'
                    ? 'Every application has been decided. New ones appear here.'
                    : 'Try another status filter.'
                }
              />
            ) : (
              rows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className={`hm-card-hover hm-card-row ${styles.listButton} ${selected?.id === row.id ? styles.listButtonActive : ''}`}
                  onClick={() => setSelectedId(row.id)}
                  aria-pressed={selected?.id === row.id}
                >
                  <span className={styles.avatar} aria-hidden="true">
                    {tab === 'partners' ? (
                      <i
                        className={`bi ${row.type === 'WORKSHOP' ? 'bi-tools' : 'bi-fuel-pump-fill'}`}
                        aria-hidden="true"
                      />
                    ) : (
                      initials(row.user?.name)
                    )}
                  </span>
                  <span className="flex-grow-1 min-w-0">
                    <span className="d-block fw-semibold text-truncate">{nameOf(tab, row)}</span>
                    <span className="d-block small text-muted-hm text-truncate">
                      {tab === 'partners'
                        ? `${humanize(row.type)} · ${row.area} · ${row.owner?.name}`
                        : `${row.services.map((service) => service.name).join(', ')} · ${row.partner?.businessName ?? 'Independent'}`}
                    </span>
                  </span>
                  <span className="d-flex flex-column align-items-end gap-1 small text-muted-hm">
                    <ApprovalBadge status={row.verificationStatus} />
                    {timeAgo(row.createdAt)}
                  </span>
                </button>
              ))
            )}
          </div>
          <Pagination
            meta={list.data?.meta}
            page={page}
            onPage={(next) => update({ page: next })}
            disabled={list.loading}
            noun={tab === 'partners' ? 'businesses' : 'providers'}
          />
        </div>

        {/* ---------- The selected application ---------- */}
        <div className={styles.sticky}>
          {list.loading && !selected ? (
            <div className="card p-4">
              <Skeleton width="50%" height={22} />
              <div className="mt-3">
                <SkeletonText lines={6} />
              </div>
            </div>
          ) : selected ? (
            <Application
              tab={tab}
              item={selected}
              onView={(url, title) => setViewer({ url, title })}
              onDecide={(decisionStatus) => {
                setReason('')
                setDecision({ item: selected, status: decisionStatus })
              }}
            />
          ) : null}
        </div>
      </div>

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

// The right-hand panel: who they are, their documents, the decision buttons
function Application({ tab, item, onView, onDecide }) {
  const isPartner = tab === 'partners'
  const documents = isPartner
    ? [{ key: 'doc', label: 'Business licence', url: item.documentUrl }]
    : [
        ...DOCUMENT_SLOTS.map((slot) => ({ key: slot.type, label: slot.label, url: item.documents?.[slot.type] })),
        // Day 3 single document (older accounts), if any
        ...(item.documentUrl ? [{ key: 'legacy', label: 'Document', url: item.documentUrl }] : []),
      ]
  const missing = documents.filter((doc) => !doc.url).length
  const pumpNotApproved =
    !isPartner &&
    item.services?.some((service) => service.code === 'FUEL') &&
    item.partner?.verificationStatus !== 'APPROVED'

  return (
    <section className={`card ${shared.section}`} aria-label="Application">
      <div className={shared.sectionHeader}>
        <h3 className="text-truncate">{nameOf(tab, item)}</h3>
        <ApprovalBadge status={item.verificationStatus} />
      </div>
      <div className={`${shared.sectionBody} d-flex flex-column gap-4`}>
        {item.verificationStatus === 'REJECTED' && item.rejectionReason && (
          <div className="alert alert-danger mb-0 small">
            <strong>Rejected:</strong> {item.rejectionReason}
          </div>
        )}

        <dl className={styles.facts}>
          {isPartner ? (
            <>
              <Fact label="Type" value={humanize(item.type)} />
              <Fact label="Area" value={item.area} />
              <Fact label="Address" value={item.address} wide />
              <Fact label="Business phone" value={item.phone} />
              <Fact label="Riders / mechanics" value={item.providerIds?.length ?? 0} />
              <Fact
                label="Services offered"
                value={item.services?.length ? item.services.map((service) => service.name).join(', ') : 'Not set'}
                wide
              />
              <Fact label="Owner" value={item.owner?.name} />
              <Fact label="Owner contact" value={`${item.owner?.phone ?? ''} · ${item.owner?.email ?? ''}`} />
              <Fact label="Location" value={`${item.lat.toFixed(4)}, ${item.lng.toFixed(4)}`} />
            </>
          ) : (
            <>
              <Fact label="CNIC" value={item.cnicNumber} />
              <Fact label="Phone" value={item.user?.phone} />
              <Fact label="Email" value={item.user?.email} wide />
              <Fact label="Services" value={item.services.map((service) => service.name).join(', ')} wide />
              <Fact
                label="Vehicle"
                value={`${humanize(item.vehicleType)}${item.vehicleNumber ? ` · ${item.vehicleNumber}` : ''}${item.vehicleModel ? ` · ${item.vehicleModel}` : ''}`}
              />
              <Fact label="City" value={item.user?.city} />
              <Fact
                label="Works for"
                value={
                  item.partner
                    ? `${item.partner.businessName} (${humanize(item.partner.verificationStatus)})`
                    : 'Independent'
                }
                wide
              />
            </>
          )}
          <Fact label="Applied" value={formatDateTime(item.createdAt)} />
          {item.verifiedAt && (
            <Fact
              label="Decided"
              value={`${formatDateTime(item.verifiedAt)} by ${item.verifiedBy?.name ?? 'an admin'}`}
            />
          )}
        </dl>

        <div>
          <h4 className="h6 mb-2">
            Documents {missing > 0 && <span className="badge text-bg-warning ms-1">{missing} missing</span>}
          </h4>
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
        </div>

        {pumpNotApproved && (
          <div className="alert alert-warning small mb-0">
            <i className="bi bi-info-circle me-1" aria-hidden="true" />
            This fuel rider&apos;s petrol pump is not approved yet. Approve the pump first (the server refuses
            otherwise).
          </div>
        )}

        {/* Approve what is not approved; reject (or take back an approval) */}
        <div className="d-flex flex-wrap gap-2">
          {item.verificationStatus !== 'APPROVED' && (
            <button type="button" className="btn btn-success" onClick={() => onDecide('APPROVED')}>
              <i className="bi bi-check-lg me-1" aria-hidden="true" /> Approve
            </button>
          )}
          {item.verificationStatus !== 'REJECTED' && (
            <button type="button" className="btn btn-outline-danger" onClick={() => onDecide('REJECTED')}>
              <i className="bi bi-x-lg me-1" aria-hidden="true" />
              {item.verificationStatus === 'APPROVED' ? 'Revoke approval' : 'Reject'}
            </button>
          )}
        </div>
      </div>
    </section>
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

function ListSkeleton() {
  return Array.from({ length: 4 }, (_, index) => (
    <div key={index} className={styles.listButton}>
      <Skeleton circle width={40} height={40} />
      <div className="flex-grow-1">
        <Skeleton width="45%" height={14} className="mb-2" />
        <Skeleton width="75%" height={12} />
      </div>
      <Skeleton width={80} height={20} />
    </div>
  ))
}
