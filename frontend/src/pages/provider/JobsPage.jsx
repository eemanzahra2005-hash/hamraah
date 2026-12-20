// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors'
import { providerApi } from '../../api/providerApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { StatusBadge } from '../../components/StatusBadge/StatusBadge'
import { serviceStyle } from '../../config/services'
import { useDebounce } from '../../hooks/useDebounce'
import { useProvider } from '../../hooks/useProvider'
import { formatDateTime, formatPKR, shortId } from '../../utils/format'
import shared from '../customer/Customer.module.scss'

const PAGE_SIZE = 10

// The rider's own filter pills (no SEARCHING: a job is only "mine" once I accept it)
const JOB_FILTERS = [
  { value: '', label: 'All' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'ON_THE_WAY', label: 'On the way' },
  { value: 'ARRIVED', label: 'Arrived' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

// /provider/jobs: every job I accepted, newest first.
// GET /api/providers/me/jobs?status=&service=&search=&page=&limit= (Day 10)
// The filters live in the URL (?status=COMPLETED&q=ict&page=2), so a reload
// or the Back button keeps them. The search box is DEBOUNCED (400 ms).
// A row opens /provider/jobs/:id: the job details with the invoice.
// UI animations: each row reacts to hover / tap (hm-card-hover hm-card-row:
// it slides right, a gradient border runs around it, the icon bounces).
export default function JobsPage() {
  const { profile } = useProvider()
  const [params, setParams] = useSearchParams()
  const statusFilter = params.get('status') ?? ''
  const serviceFilter = params.get('service') ?? ''
  const query = params.get('q') ?? ''
  const page = Math.max(1, Number(params.get('page')) || 1)

  const [search, setSearch] = useState(query)
  const debouncedSearch = useDebounce(search.trim(), 400)
  // The answer is saved WITH the filters it belongs to (key): while the key
  // on screen differs from the newest one, the list is "loading"
  const [list, setList] = useState({ key: null, status: 'loading', items: [], meta: null, error: null })
  const [reload, setReload] = useState(0)
  const key = `${page}|${statusFilter}|${serviceFilter}|${query}|${reload}`

  const updateParams = (changes) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
  }

  // Only the debounced text goes into the URL (and from there to the API)
  useEffect(() => {
    if (debouncedSearch === query) return
    const next = new URLSearchParams(params)
    if (debouncedSearch) next.set('q', debouncedSearch)
    else next.delete('q')
    next.delete('page')
    setParams(next, { replace: true })
  }, [debouncedSearch, query, params, setParams])

  // A new filter cancels the older call: a slow answer never replaces a newer list
  useEffect(() => {
    const controller = new AbortController()
    providerApi
      .jobs(
        {
          page,
          limit: PAGE_SIZE,
          ...(statusFilter && { status: statusFilter }),
          ...(serviceFilter && { service: serviceFilter }),
          ...(query && { search: query }),
        },
        controller.signal,
      )
      .then((result) => setList({ key, status: 'done', items: result.data, meta: result.meta, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) {
          setList({ key, status: 'error', items: [], meta: null, error: getErrorMessage(error) })
        }
      })
    return () => controller.abort()
  }, [key, page, statusFilter, serviceFilter, query])

  // The old rows stay (dimmed) while the new filter loads
  const loading = list.key !== key
  const filtered = Boolean(statusFilter || serviceFilter || query)
  const meta = list.meta
  const services = profile?.services ?? []

  return (
    <div className={shared.page}>
      <PageHeader title="My jobs" subtitle="Every job you accepted. Open one for its timeline, payment and invoice." />

      <div className={shared.toolbar}>
        <div className={shared.search}>
          <i className="bi bi-search" aria-hidden="true" />
          <label htmlFor="job-search" className="visually-hidden">
            Search jobs
          </label>
          <input
            id="job-search"
            type="search"
            className="form-control"
            placeholder="Search by address or plate (e.g. G-9, ICT-4321)"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            maxLength={60}
          />
        </div>
        {services.length > 1 && (
          <div>
            <label htmlFor="job-service" className="visually-hidden">
              Service
            </label>
            <select
              id="job-service"
              className="form-select"
              value={serviceFilter}
              onChange={(event) => updateParams({ service: event.target.value, page: '' })}
            >
              <option value="">All my services</option>
              {services.map((service) => (
                <option key={service.code} value={service.code}>
                  {service.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      <div className={shared.pills} role="group" aria-label="Filter by status">
        {JOB_FILTERS.map((filter) => (
          <button
            key={filter.value || 'all'}
            type="button"
            className={`${shared.pill} ${statusFilter === filter.value ? shared.pillActive : ''}`}
            aria-pressed={statusFilter === filter.value}
            onClick={() => updateParams({ status: filter.value, page: '' })}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden" aria-busy={loading} aria-live="polite">
        {!loading && list.status === 'error' ? (
          <EmptyState
            tone="danger"
            icon="bi-wifi-off"
            title="Could not load your jobs"
            message={list.error}
            action={
              <button type="button" className="btn btn-outline-primary" onClick={() => setReload((count) => count + 1)}>
                Try again
              </button>
            }
          />
        ) : loading && list.items.length === 0 ? (
          <RowSkeletons />
        ) : list.items.length === 0 ? (
          filtered ? (
            <EmptyState
              icon="bi-search"
              title="No jobs match"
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
              icon="bi-briefcase"
              title="No jobs yet"
              message="Go online on your dashboard. Accepted offers show up here."
              action={
                <Link to="/provider" className="btn btn-primary">
                  Go to my dashboard
                </Link>
              }
            />
          )
        ) : (
          <div style={{ opacity: loading ? 0.6 : 1, transition: 'opacity 0.2s' }}>
            {list.items.map((job) => (
              <Link
                key={job.id}
                to={`/provider/jobs/${job.id}`}
                className={`hm-card-hover hm-card-row ${shared.requestRow}`}
              >
                <span className="icon-tile">
                  <i className={`bi ${serviceStyle(job.service.code).icon}`} aria-hidden="true" />
                </span>
                <div className={shared.rowMain}>
                  <div className={shared.rowTitle}>
                    {job.service.name} <span className="text-muted-hm small fw-normal">{shortId(job.id)}</span>
                  </div>
                  <div className={shared.rowSub}>
                    {formatDateTime(job.createdAt)} · {job.customer?.name} · {job.vehicle.make} {job.vehicle.model} (
                    {job.vehicle.plateNumber})
                  </div>
                  <div className={shared.rowSub}>
                    <i className="bi bi-geo-alt me-1" aria-hidden="true" />
                    {job.address}
                  </div>
                </div>
                <div className={shared.rowEnd}>
                  <StatusBadge status={job.status} />
                  <span>{formatPKR(job.finalPrice ?? job.priceEstimate)}</span>
                  {job.status === 'COMPLETED' && (
                    <span className="small text-muted-hm">
                      <i className="bi bi-file-earmark-pdf me-1" aria-hidden="true" />
                      Invoice
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {meta?.totalPages > 1 && (
        <nav className="d-flex flex-wrap align-items-center justify-content-between gap-2" aria-label="Pages">
          <span className="small text-muted-hm">
            Page {meta.page} of {meta.totalPages} · {meta.total} jobs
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
    <div key={index} className={shared.requestRow}>
      <Skeleton width={44} height={44} radius={10} />
      <div className="flex-grow-1">
        <Skeleton width="40%" height={14} className="mb-2" />
        <Skeleton width="70%" height={12} />
      </div>
      <Skeleton width={90} height={22} />
    </div>
  ))
}
