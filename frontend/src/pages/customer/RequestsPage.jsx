// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useSearchParams } from 'react-router-dom'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { StatusBadge } from '../../components/StatusBadge/StatusBadge'
import { STATUS_FILTERS } from '../../config/requestStatus'
import { serviceStyle } from '../../config/services'
import { fetchMyBookings, selectBookings } from '../../features/bookings/bookingsSlice'
import { useDebounce } from '../../hooks/useDebounce'
import { formatDateTime, formatPKR, shortId } from '../../utils/format'
import styles from './Customer.module.scss'

const PAGE_SIZE = 10

// /customer/requests: the customer's history.
// The filters live in the URL (?status=COMPLETED&q=blue&page=2), so they
// survive a page reload and the browser's Back button works as expected.
// The search box is DEBOUNCED: the request is sent 400 ms after the last
// key press, not once per letter (GET /api/requests/my?search=...).
// UI animations: each row reacts to hover / tap (hm-card-hover hm-card-row:
// it slides right, a gradient border runs around it, the icon bounces).
export default function RequestsPage() {
  const dispatch = useDispatch()
  const [params, setParams] = useSearchParams()
  const { items, meta, status, error } = useSelector(selectBookings)

  const statusFilter = params.get('status') ?? ''
  const query = params.get('q') ?? ''
  const page = Math.max(1, Number(params.get('page')) || 1)

  // The input is controlled by its own state; only the DEBOUNCED value goes
  // into the URL (and from there into the API call)
  const [search, setSearch] = useState(query)
  const debouncedSearch = useDebounce(search.trim(), 400)
  const [reload, setReload] = useState(0) // "Try again" after an error

  // Write a new value into the URL (and go back to page 1 when filtering)
  const updateParams = (changes) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
  }

  useEffect(() => {
    if (debouncedSearch === query) return
    const next = new URLSearchParams(params)
    if (debouncedSearch) next.set('q', debouncedSearch)
    else next.delete('q')
    next.delete('page')
    setParams(next, { replace: true })
  }, [debouncedSearch, query, params, setParams])

  // Fetch whenever the URL filters change. A thunk's promise has .abort():
  // a slow, older answer can never replace the list of a newer filter.
  useEffect(() => {
    const request = dispatch(
      fetchMyBookings({
        page,
        limit: PAGE_SIZE,
        ...(statusFilter && { status: statusFilter }),
        ...(query && { search: query }),
      }),
    )
    return () => request.abort()
  }, [dispatch, page, statusFilter, query, reload])

  const loading = status === 'idle' || status === 'loading'
  const filtered = Boolean(statusFilter || query)

  return (
    <div className={styles.page}>
      <PageHeader
        title="My requests"
        subtitle="Every request you made, newest first. Open one for its timeline, payment, invoice and review."
        actions={
          <Link to="/customer/book" className="btn btn-primary">
            <i className="bi bi-lightning-charge-fill me-1" aria-hidden="true" /> Book help
          </Link>
        }
      />

      <div className={styles.toolbar}>
        <div className={styles.search}>
          <i className="bi bi-search" aria-hidden="true" />
          <label htmlFor="request-search" className="visually-hidden">
            Search requests
          </label>
          <input
            id="request-search"
            type="search"
            className="form-control"
            placeholder="Search by service, address or plate (e.g. Blue Area, ICT-1234)"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            maxLength={60}
          />
        </div>
      </div>
      <div className={styles.pills} role="group" aria-label="Filter by status">
        {STATUS_FILTERS.map((filter) => (
          <button
            key={filter.value || 'all'}
            type="button"
            className={`${styles.pill} ${statusFilter === filter.value ? styles.pillActive : ''}`}
            aria-pressed={statusFilter === filter.value}
            onClick={() => updateParams({ status: filter.value, page: '' })}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden" aria-busy={loading} aria-live="polite">
        {status === 'failed' ? (
          <EmptyState
            tone="danger"
            icon="bi-wifi-off"
            title="Could not load your requests"
            message={error}
            action={
              <button type="button" className="btn btn-outline-primary" onClick={() => setReload((count) => count + 1)}>
                Try again
              </button>
            }
          />
        ) : loading && items.length === 0 ? (
          <RowSkeletons />
        ) : items.length === 0 ? (
          filtered ? (
            <EmptyState
              icon="bi-search"
              title="No requests match"
              message="Try another word, or clear the filters."
              action={
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={() => {
                    setSearch('')
                    setParams({}, { replace: true })
                  }}
                >
                  Clear filters
                </button>
              }
            />
          ) : (
            <EmptyState
              icon="bi-signpost-2"
              title="No requests yet"
              message="When you book fuel, a mechanic or a tow, it shows up here with its live status."
              action={
                <Link to="/customer/book" className="btn btn-primary">
                  Book your first service
                </Link>
              }
            />
          )
        ) : (
          <div style={{ opacity: loading ? 0.6 : 1, transition: 'opacity 0.2s' }}>
            {items.map((request) => (
              <Link
                key={request.id}
                to={`/customer/requests/${request.id}`}
                className={`hm-card-hover hm-card-row ${styles.requestRow}`}
              >
                <span className="icon-tile">
                  <i className={`bi ${serviceStyle(request.service.code).icon}`} aria-hidden="true" />
                </span>
                <div className={styles.rowMain}>
                  <div className={styles.rowTitle}>
                    {request.service.name} <span className="text-muted-hm small fw-normal">{shortId(request.id)}</span>
                  </div>
                  <div className={styles.rowSub}>
                    {formatDateTime(request.createdAt)} · {request.vehicle.make} {request.vehicle.model} (
                    {request.vehicle.plateNumber})
                  </div>
                  <div className={styles.rowSub}>
                    <i className="bi bi-geo-alt me-1" aria-hidden="true" />
                    {request.address}
                  </div>
                </div>
                <div className={styles.rowEnd}>
                  <StatusBadge status={request.status} />
                  <span>{formatPKR(request.finalPrice ?? request.priceEstimate)}</span>
                  {request.receiptStatus && (
                    <span className="small text-muted-hm">
                      <i className="bi bi-receipt me-1" aria-hidden="true" />
                      Receipt {request.receiptStatus.toLowerCase()}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {meta.totalPages > 1 && (
        <nav className="d-flex flex-wrap align-items-center justify-content-between gap-2" aria-label="Pages">
          <span className="small text-muted-hm">
            Page {meta.page} of {meta.totalPages} · {meta.total} requests
          </span>
          <div className="btn-group">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              disabled={page <= 1 || loading}
              onClick={() => updateParams({ page: String(page - 1) })}
            >
              <i className="bi bi-chevron-left" aria-hidden="true" /> Previous
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              disabled={page >= meta.totalPages || loading}
              onClick={() => updateParams({ page: String(page + 1) })}
            >
              Next <i className="bi bi-chevron-right" aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}
    </div>
  )
}

function RowSkeletons() {
  return Array.from({ length: 4 }, (_, index) => (
    <div key={index} className={styles.requestRow}>
      <Skeleton width={44} height={44} radius={10} />
      <div className="flex-grow-1">
        <Skeleton width="40%" height={14} className="mb-2" />
        <Skeleton width="70%" height={12} />
      </div>
      <Skeleton width={90} height={22} />
    </div>
  ))
}
