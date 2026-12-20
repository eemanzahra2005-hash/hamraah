// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/adminApi'
import { getErrorMessage } from '../../api/errors'
import { Avatar } from '../../components/Avatar/Avatar'
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal'
import { DataTable, RowLink } from '../../components/DataTable/DataTable'
import { DocumentViewer } from '../../components/DocumentViewer/DocumentViewer'
import { Drawer, DrawerSection } from '../../components/Drawer/Drawer'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { FilterChips } from '../../components/FilterChips/FilterChips'
import { ListToolbar, ListToolbarRow } from '../../components/ListToolbar/ListToolbar'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Pagination } from '../../components/Pagination/Pagination'
import { RelativeTime } from '../../components/RelativeTime/RelativeTime'
import { ServiceIcon } from '../../components/ServiceIcon/ServiceIcon'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { useKeyedFetch } from '../../hooks/useKeyedFetch'
import { useListPage } from '../../hooks/useListPage'
import { useToast } from '../../hooks/useToast'
import { backendFileUrl, formatDateTime, formatPKR, shortId } from '../../utils/format'
import styles from './Admin.module.scss'
import { RECEIPT_BADGE } from './adminConfig'

const NOTE = { min: 3, max: 300 } // ReviewReceiptDto.note: @Length(3, 300)
// ?receipt= is empty for the default tab ("Needs review" = UNREADABLE)
const RESULT_CHIPS = [
  { value: '', label: 'Needs review', countKey: 'UNREADABLE', dot: 'warning' },
  { value: 'MISMATCH', label: 'Mismatch', dot: 'danger' },
  { value: 'MATCH', label: 'Match', dot: 'success' },
]

function fetchReceipts({ receipt, ...params }, signal, options) {
  return adminApi.requests({ ...params, receipt: receipt || 'UNREADABLE' }, signal, options)
}

// Day 11: /admin/receipts. Day 5 reads the pump receipt of every fuel job
// with OCR (Tesseract) and compares litres and amount with the order:
//   MATCH      within 5%, nothing to do
//   MISMATCH   the pump's owner was told (possible fuel theft)
//   UNREADABLE OCR could not read it: an ADMIN looks at the photo and decides
// List: GET /api/admin/requests?receipt=<status>. The decision is
// PATCH /api/admin/requests/:id/receipt-check { status, note, litresRead?,
// amountRead? } and only works on an UNREADABLE receipt (409 otherwise),
// so MATCH and MISMATCH are shown read-only.
// UI round "professional tables": result chips (counts from GET /admin/stats),
// a sortable table, and the receipt in a side drawer (?id=).
export default function ReceiptsPage() {
  const toast = useToast()
  const list = useListPage({
    filters: ['receipt'],
    sorts: ['createdAt', 'price', 'customer', 'provider'],
    fetch: fetchReceipts,
  })
  const stats = useKeyedFetch('stats', (signal, options) => adminApi.stats(signal, options))
  const counts = (stats.data ?? stats.previous)?.fuelReceipts
  const receipt = list.values.receipt

  const afterDecision = (status, id) => {
    toast.success(
      status === 'MATCH' ? 'Marked as matching. Nothing more to do.' : "Flagged. The pump's owner has been told.",
      'Receipt reviewed',
    )
    // The request left "Needs review": show the list where it is now, drawer open
    list.update({ receipt: status, id, page: '' })
    stats.refresh()
  }

  const columns = [
    {
      key: 'receipt',
      label: 'Receipt',
      sort: 'createdAt',
      sortFirst: 'desc',
      skeleton: 'media',
      card: 'title',
      render: (row) => (
        <div className="d-flex align-items-center gap-2 min-w-0">
          <ServiceIcon code={row.service.code} size={28} />
          <div className="min-w-0">
            <RowLink to={list.hrefFor(row.id)}>
              Receipt <span className="font-monospace small">{shortId(row.id)}</span>
            </RowLink>
            <div className="small text-muted-hm text-truncate">
              <RelativeTime iso={row.completedAt ?? row.createdAt} />
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'provider',
      label: 'Rider',
      sort: 'provider',
      hideBelow: 'md',
      render: (row) => (
        <span className="d-inline-flex align-items-center gap-2 min-w-0">
          <Avatar name={row.provider?.name ?? 'Rider'} size="sm" />
          <span className="min-w-0">
            <span className="d-block text-truncate">{row.provider?.name ?? 'Rider'}</span>
            <span className="d-block small text-muted-hm text-truncate">{row.partner?.businessName ?? 'no pump'}</span>
          </span>
        </span>
      ),
    },
    { key: 'customer', label: 'Customer', sort: 'customer', hideBelow: 'xl', render: (row) => row.customer?.name },
    {
      key: 'amount',
      label: 'Amount',
      sort: 'price',
      sortFirst: 'desc',
      align: 'end',
      render: (row) => <span className="text-nowrap">{formatPKR(row.finalPrice ?? row.priceEstimate)}</span>,
    },
    {
      key: 'result',
      label: 'Result',
      skeleton: 'badge',
      card: 'aside',
      render: (row) => <ResultBadge status={row.receiptStatus} />,
    },
  ]

  return (
    <div className={styles.listPage}>
      <PageHeader
        title="Fuel receipts"
        subtitle="OCR reads every pump receipt and compares it with the order. Receipts it could not read wait for you here."
      />

      <ListToolbar label="Filter receipts">
        <ListToolbarRow scroll>
          <FilterChips
            label="Receipt result"
            options={RESULT_CHIPS}
            value={receipt}
            onChange={(value) => list.update({ receipt: value })}
            counts={counts}
          />
        </ListToolbarRow>
      </ListToolbar>

      <DataTable
        caption="Fuel receipts"
        openLabel="Select a row to check the receipt"
        columns={columns}
        rows={list.rows}
        sort={list.sort}
        order={list.order}
        onSort={list.setSort}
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
              icon="bi-exclamation-triangle"
              title="Could not load the receipts"
              message={list.list.error}
              action={
                <button type="button" className="btn btn-outline-primary" onClick={list.list.reload}>
                  Try again
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={!receipt ? 'bi-check2-all' : 'bi-receipt'}
              title={!receipt ? 'Nothing to review' : 'No receipts here'}
              message={
                !receipt
                  ? 'Every receipt was read by OCR or already reviewed.'
                  : 'Fuel receipts with this result appear here.'
              }
            />
          )
        }
      />

      <Pagination
        meta={list.meta}
        page={list.page}
        onPage={(page) => list.update({ page })}
        disabled={list.busy}
        noun="receipts"
        pageSize={list.limit}
        onPageSize={list.setLimit}
      />

      <ReceiptDrawer id={list.selectedId} onClose={list.closeDrawer} onDecided={afterDecision} />
    </div>
  )
}

function ResultBadge({ status }) {
  const badge = RECEIPT_BADGE[status]
  if (!badge) return <span className="text-muted-hm small">—</span>
  return (
    <span
      className={`badge rounded-pill bg-${badge.tone}-subtle text-${badge.tone}-emphasis border border-${badge.tone}-subtle`}
    >
      <i className={`bi ${badge.icon} me-1`} aria-hidden="true" />
      {badge.label}
    </span>
  )
}

// One receipt in the drawer: photo (click to zoom), OCR vs the order,
// notes, OCR text, and for an UNREADABLE one the admin's decision.
// GET /api/admin/requests/:id has the receiptCheck.
function ReceiptDrawer({ id, onClose, onDecided }) {
  const toast = useToast()
  const [shownId, setShownId] = useState(id)
  if (id && id !== shownId) setShownId(id)
  const detail = useKeyedFetch(shownId ? `receipt:${shownId}` : 'none', (signal, options) =>
    shownId ? adminApi.request(shownId, signal, options) : Promise.resolve(null),
  )
  const request = detail.data
  const check = request?.receiptCheck

  const [viewing, setViewing] = useState(false)
  const [decision, setDecision] = useState(null) // 'MATCH' | 'MISMATCH'
  const [form, setForm] = useState({ note: '', litresRead: '', amountRead: '' })
  const [saving, setSaving] = useState(false)
  const noteOk = form.note.trim().length >= NOTE.min

  const closeDecision = () => {
    setDecision(null)
    setForm({ note: '', litresRead: '', amountRead: '' })
  }

  const save = async () => {
    setSaving(true)
    try {
      // Empty number boxes are left out (the backend keeps what OCR read)
      const body = { status: decision, note: form.note.trim() }
      if (form.litresRead !== '') body.litresRead = Number(form.litresRead)
      if (form.amountRead !== '') body.amountRead = Number(form.amountRead)
      await adminApi.reviewReceipt(request.id, body)
      closeDecision()
      onDecided(decision, request.id)
      detail.refresh()
    } catch (error) {
      toast.error(getErrorMessage(error), 'Could not save the review')
    } finally {
      setSaving(false)
    }
  }

  const badge = check && RECEIPT_BADGE[check.status]

  return (
    <>
      <Drawer
        open={Boolean(id)}
        onClose={onClose}
        size="lg"
        title={request ? `Receipt ${shortId(request.id)}` : 'Receipt'}
        subtitle={
          request &&
          `${request.provider?.name ?? 'Rider'} · ${request.partner?.businessName ?? 'no pump'}${check ? ` · read ${formatDateTime(check.checkedAt)}` : ''}`
        }
        media={
          request ? <ServiceIcon code={request.service.code} size={36} /> : <Skeleton circle width={44} height={44} />
        }
        badge={badge && <ResultBadge status={check.status} />}
        footer={
          request && (
            <>
              {check?.status === 'UNREADABLE' && (
                <>
                  <button type="button" className="btn btn-success" onClick={() => setDecision('MATCH')}>
                    <i className="bi bi-check-lg me-1" aria-hidden="true" /> It matches
                  </button>
                  <button type="button" className="btn btn-outline-danger" onClick={() => setDecision('MISMATCH')}>
                    <i className="bi bi-flag-fill me-1" aria-hidden="true" /> It does not match
                  </button>
                </>
              )}
              <Link
                to={`/admin/requests?id=${request.id}`}
                state={{ hmDrawer: true }}
                className="btn btn-outline-primary"
              >
                Open the request
              </Link>
            </>
          )
        }
      >
        {detail.error ? (
          <EmptyState
            compact
            tone="danger"
            icon="bi-exclamation-triangle"
            title="Could not load"
            message={detail.error}
          />
        ) : !request ? (
          <>
            <Skeleton height={220} radius={12} />
            <SkeletonText lines={4} />
          </>
        ) : !check ? (
          <EmptyState
            compact
            icon="bi-receipt"
            title="No receipt"
            message="No receipt was uploaded for this request yet."
          />
        ) : (
          <>
            <button
              type="button"
              className={styles.receiptImage}
              onClick={() => setViewing(true)}
              title="Zoom the receipt"
            >
              <img src={backendFileUrl(check.imageUrl)} alt={`Fuel receipt of request ${shortId(request.id)}`} />
            </button>

            <div className={styles.compare}>
              <div>
                <span>Litres read</span>
                <strong>{check.litresRead !== null ? `${check.litresRead} L` : '—'}</strong>
              </div>
              <div>
                <span>Litres ordered</span>
                <strong>{check.expectedLitres} L</strong>
              </div>
              <div>
                <span>OCR confidence</span>
                <strong>{check.ocrConfidence !== null ? `${Math.round(check.ocrConfidence)}%` : '—'}</strong>
              </div>
              <div>
                <span>Amount read</span>
                <strong>{check.amountRead !== null ? formatPKR(check.amountRead) : '—'}</strong>
              </div>
              <div>
                <span>Amount expected</span>
                <strong>{formatPKR(check.expectedAmount)}</strong>
              </div>
              <div>
                <span>Allowed difference</span>
                <strong>±{check.tolerancePercent}%</strong>
              </div>
            </div>

            {check.notes?.length > 0 && (
              <DrawerSection title="OCR notes" icon="bi-info-circle">
                <ul className="small mb-0 ps-3">
                  {check.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </DrawerSection>
            )}

            <details>
              <summary className="small fw-semibold">What OCR read</summary>
              <pre className={`${styles.ocrText} mt-2`}>{check.ocrText || '(no text found)'}</pre>
            </details>

            {check.review ? (
              <div className="alert alert-secondary small mb-0">
                <strong>Reviewed by {check.review.byName}</strong> on {formatDateTime(check.review.at)}:{' '}
                {check.review.note}
              </div>
            ) : (
              check.status !== 'UNREADABLE' && (
                <p className="small text-muted-hm mb-0">
                  Only an unreadable receipt is decided by hand.{' '}
                  {check.status === 'MISMATCH' && "The pump's owner was told."}
                </p>
              )
            )}
          </>
        )}
      </Drawer>

      {check && (
        <DocumentViewer
          show={viewing}
          url={check.imageUrl}
          title={`Receipt ${shortId(request.id)}`}
          onClose={() => setViewing(false)}
        />
      )}

      <ConfirmModal
        show={Boolean(decision)}
        title={decision === 'MATCH' ? 'Approve this receipt?' : 'Flag this receipt?'}
        message={
          decision === 'MATCH'
            ? 'You read the photo and it matches the order.'
            : "You read the photo and it does NOT match the order. The pump's owner gets a notification with your note."
        }
        icon={decision === 'MATCH' ? 'bi-check-circle-fill' : 'bi-flag-fill'}
        variant={decision === 'MATCH' ? 'success' : 'danger'}
        confirmLabel={decision === 'MATCH' ? 'Approve' : 'Flag'}
        loading={saving}
        confirmDisabled={!noteOk}
        onConfirm={save}
        onCancel={closeDecision}
      >
        <label htmlFor="receipt-note" className="form-label fw-semibold small">
          Note (what you could read)
        </label>
        <textarea
          id="receipt-note"
          className="form-control"
          rows={2}
          value={form.note}
          onChange={(event) => setForm({ ...form, note: event.target.value })}
          minLength={NOTE.min}
          maxLength={NOTE.max}
          placeholder="e.g. Blurry, but 3.00 L and Rs 796 are visible"
        />
        <div className="row g-2 mt-1">
          <div className="col-6">
            <label htmlFor="receipt-litres" className="form-label small mb-1">
              Litres on receipt
            </label>
            <input
              id="receipt-litres"
              type="number"
              className="form-control"
              min={0}
              max={100}
              step={0.01}
              value={form.litresRead}
              onChange={(event) => setForm({ ...form, litresRead: event.target.value })}
              placeholder="optional"
            />
          </div>
          <div className="col-6">
            <label htmlFor="receipt-amount" className="form-label small mb-1">
              Amount (PKR)
            </label>
            <input
              id="receipt-amount"
              type="number"
              className="form-control"
              min={0}
              max={100000}
              step={0.01}
              value={form.amountRead}
              onChange={(event) => setForm({ ...form, amountRead: event.target.value })}
              placeholder="optional"
            />
          </div>
        </div>
      </ConfirmModal>
    </>
  )
}
