// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/adminApi'
import { getErrorMessage } from '../../api/errors'
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal'
import { DocumentViewer } from '../../components/DocumentViewer/DocumentViewer'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Pagination } from '../../components/Pagination/Pagination'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { useToast } from '../../hooks/useToast'
import { backendFileUrl, formatDateTime, formatNumber, formatPKR, shortId } from '../../utils/format'
import shared from '../customer/Customer.module.scss'
import styles from './Admin.module.scss'
import { RECEIPT_BADGE } from './adminConfig'
import { useKeyedFetch, useUrlFilters } from './adminHooks'

const PAGE_SIZE = 10
const NOTE = { min: 3, max: 300 } // ReviewReceiptDto.note: @Length(3, 300)
const TABS = [
  { value: 'UNREADABLE', label: 'Needs review' },
  { value: 'MISMATCH', label: 'Mismatch' },
  { value: 'MATCH', label: 'Match' },
]

// Day 11: /admin/receipts. Day 5 reads the pump receipt of every fuel job
// with OCR (Tesseract) and compares litres and amount with the order:
//   MATCH      within 5%, nothing to do
//   MISMATCH   the pump's owner was told (possible fuel theft)
//   UNREADABLE OCR could not read it: an ADMIN looks at the photo and decides
// List: GET /api/admin/requests?receipt=<status>. The decision is
// PATCH /api/admin/requests/:id/receipt-check { status, note, litresRead?,
// amountRead? } and only works on an UNREADABLE receipt (409 otherwise),
// so MATCH and MISMATCH are shown read-only.
// UI animations: each row of the queue reacts to hover / tap (hm-card-hover
// hm-card-row: it slides right, a gradient border runs around it).
export default function ReceiptsPage() {
  const toast = useToast()
  const { get, update, page } = useUrlFilters()
  const tab = TABS.some((item) => item.value === get('receipt')) ? get('receipt') : 'UNREADABLE'
  const selectedId = get('id')

  const stats = useKeyedFetch('stats', (signal) => adminApi.stats(signal))
  const list = useKeyedFetch(`${tab}|${page}`, (signal) =>
    adminApi.requests({ receipt: tab, page, limit: PAGE_SIZE }, signal),
  )
  const detail = useKeyedFetch(selectedId || 'none', (signal) =>
    selectedId ? adminApi.request(selectedId, signal) : Promise.resolve(null),
  )
  const shown = list.data ?? list.previous
  const rows = shown?.data ?? []
  const counts = stats.data?.fuelReceipts ?? stats.previous?.fuelReceipts

  const select = (id) => update({ id, page })
  const afterDecision = (status) => {
    toast.success(
      status === 'MATCH' ? 'Marked as matching. Nothing more to do.' : "Flagged. The pump's owner has been told.",
      'Receipt reviewed',
    )
    // The request left the "Needs review" list: show it where it is now
    update({ receipt: status, id: selectedId })
    stats.reload()
    detail.reload()
  }

  return (
    <div className={shared.page}>
      <PageHeader
        title="Fuel receipts"
        subtitle="OCR reads every pump receipt and compares it with the order. Receipts it could not read wait for you here."
      />

      <div className={shared.pills} role="group" aria-label="Receipt result">
        {TABS.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`${shared.pill} ${tab === item.value ? shared.pillActive : ''}`}
            aria-pressed={tab === item.value}
            onClick={() => update({ receipt: item.value, id: '' })}
          >
            {item.label}
            {counts && <span className="ms-1">({formatNumber(counts[item.value] ?? 0)})</span>}
          </button>
        ))}
      </div>

      <div className={styles.split}>
        <div>
          <div className="card overflow-hidden" aria-busy={list.loading}>
            {list.error ? (
              <EmptyState
                tone="danger"
                icon="bi-exclamation-triangle"
                title="Could not load the receipts"
                message={list.error}
                action={
                  <button type="button" className="btn btn-outline-primary" onClick={list.reload}>
                    Try again
                  </button>
                }
              />
            ) : !shown ? (
              <div className="p-3">
                <SkeletonText lines={6} />
              </div>
            ) : rows.length === 0 ? (
              <EmptyState
                icon={tab === 'UNREADABLE' ? 'bi-check2-all' : 'bi-receipt'}
                title={tab === 'UNREADABLE' ? 'Nothing to review' : 'No receipts here'}
                message={
                  tab === 'UNREADABLE'
                    ? 'Every receipt was read by OCR or already reviewed.'
                    : 'Fuel receipts with this result appear here.'
                }
              />
            ) : (
              <div style={{ opacity: list.loading ? 0.6 : 1 }}>
                {rows.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    className={`hm-card-hover hm-card-row ${styles.listButton} ${row.id === selectedId ? styles.listButtonActive : ''}`}
                    onClick={() => select(row.id)}
                    aria-current={row.id === selectedId ? 'true' : undefined}
                  >
                    <i className="bi bi-receipt fs-4 text-primary" aria-hidden="true" />
                    <span className="min-w-0 flex-grow-1">
                      <span className="d-block fw-semibold text-truncate">
                        {row.provider?.name ?? 'Rider'} · {row.partner?.businessName ?? 'no pump'}
                      </span>
                      <span className="d-block small text-muted-hm text-truncate">
                        {shortId(row.id)} · {row.customer?.name} · {formatDateTime(row.completedAt ?? row.createdAt)}
                      </span>
                    </span>
                    <span className="fw-semibold text-nowrap">{formatPKR(row.finalPrice ?? row.priceEstimate)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Pagination
            meta={shown?.meta}
            page={page}
            onPage={(next) => update({ page: next, id: selectedId })}
            disabled={list.loading}
            noun="receipts"
          />
        </div>

        <div className={styles.sticky}>
          {!selectedId ? (
            <div className="card">
              <EmptyState
                compact
                icon="bi-hand-index"
                title="Pick a receipt"
                message="Its photo, what OCR read and the order it belongs to appear here."
              />
            </div>
          ) : detail.error ? (
            <div className="card">
              <EmptyState
                compact
                tone="danger"
                icon="bi-exclamation-triangle"
                title="Could not load"
                message={detail.error}
              />
            </div>
          ) : !detail.data ? (
            <div className="card card-body">
              <Skeleton height={220} />
              <div className="mt-3">
                <SkeletonText lines={4} />
              </div>
            </div>
          ) : (
            // key: a new receipt starts with a fresh form
            <ReceiptPanel key={detail.data.id} request={detail.data} onDecided={afterDecision} />
          )}
        </div>
      </div>
    </div>
  )
}

// One receipt: photo (click to zoom), OCR vs the order, notes, OCR text,
// and for an UNREADABLE one the admin's decision
function ReceiptPanel({ request, onDecided }) {
  const toast = useToast()
  const check = request.receiptCheck
  const [viewing, setViewing] = useState(false)
  const [decision, setDecision] = useState(null) // 'MATCH' | 'MISMATCH'
  const [form, setForm] = useState({ note: '', litresRead: '', amountRead: '' })
  const [saving, setSaving] = useState(false)

  if (!check) {
    return (
      <div className="card">
        <EmptyState
          compact
          icon="bi-receipt"
          title="No receipt"
          message="No receipt was uploaded for this request yet."
        />
      </div>
    )
  }

  const badge = RECEIPT_BADGE[check.status]
  const canDecide = check.status === 'UNREADABLE'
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
      onDecided(decision)
    } catch (error) {
      toast.error(getErrorMessage(error), 'Could not save the review')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="card card-body d-flex flex-column gap-3">
      <div className="d-flex align-items-start justify-content-between gap-2">
        <div className="min-w-0">
          <h2 className="h6 mb-1">
            Receipt of <span className={shared.mono}>{shortId(request.id)}</span>
          </h2>
          <div className="small text-muted-hm">
            {request.provider?.name} · {request.partner?.businessName ?? 'no pump'} · read{' '}
            {formatDateTime(check.checkedAt)}
          </div>
        </div>
        <span
          className={`badge rounded-pill bg-${badge.tone}-subtle text-${badge.tone}-emphasis border border-${badge.tone}-subtle`}
        >
          <i className={`bi ${badge.icon} me-1`} aria-hidden="true" />
          {badge.label}
        </span>
      </div>

      <button type="button" className={styles.receiptImage} onClick={() => setViewing(true)} title="Zoom the receipt">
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
        <ul className="small mb-0 ps-3">
          {check.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}

      <details>
        <summary className="small fw-semibold">What OCR read</summary>
        <pre className={`${styles.ocrText} mt-2`}>{check.ocrText || '(no text found)'}</pre>
      </details>

      {check.review && (
        <div className="alert alert-secondary small mb-0">
          <strong>Reviewed by {check.review.byName}</strong> on {formatDateTime(check.review.at)}: {check.review.note}
        </div>
      )}

      {canDecide ? (
        <div className="d-flex flex-wrap gap-2">
          <button type="button" className="btn btn-success" onClick={() => setDecision('MATCH')}>
            <i className="bi bi-check-lg me-1" aria-hidden="true" /> Approve: it matches
          </button>
          <button type="button" className="btn btn-outline-danger" onClick={() => setDecision('MISMATCH')}>
            <i className="bi bi-flag-fill me-1" aria-hidden="true" /> Flag: it does not match
          </button>
        </div>
      ) : (
        <p className="small text-muted-hm mb-0">
          Only an unreadable receipt is decided by hand. {check.status === 'MISMATCH' && "The pump's owner was told."}
        </p>
      )}

      <Link to={`/admin/requests/${request.id}`} className="small">
        Open the request <i className="bi bi-arrow-right" aria-hidden="true" />
      </Link>

      <DocumentViewer
        show={viewing}
        url={check.imageUrl}
        title={`Receipt ${shortId(request.id)}`}
        onClose={() => setViewing(false)}
      />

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
    </section>
  )
}
