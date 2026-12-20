// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors'
import { partnersApi } from '../../api/partnersApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Pagination } from '../../components/Pagination/Pagination'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { StatusBadge } from '../../components/StatusBadge/StatusBadge'
import { serviceStyle } from '../../config/services'
import { useDebounce } from '../../hooks/useDebounce'
import { usePartner } from '../../hooks/usePartner'
import { formatDateTime, formatPKR, shortId } from '../../utils/format'
import shared from '../customer/Customer.module.scss'
import styles from './Partner.module.scss'

const PAGE_SIZE = 10
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

// A partner's jobs exist once one of its providers accepted them
const JOB_FILTERS = [
  { value: '', label: 'All' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'ON_THE_WAY', label: 'On the way' },
  { value: 'ARRIVED', label: 'Arrived' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

// Day 11: /partner/jobs, every job done by this business's providers.
// GET /api/partners/me/requests?status=&service=&from=&to=&search=&page=&limit=
// The filters live in the URL (?status=COMPLETED&from=2026-12-01&page=2), so
// a reload or the Back button keeps them. The search box is debounced
// (400 ms). The service list only has the business's own services.
// UI animations: each row reacts to hover / tap (hm-card-hover hm-card-row:
// it slides right, a gradient border runs around it, the icon bounces).
export default function JobsPage() {
  const { business } = usePartner()
  const [params, setParams] = useSearchParams()
  const statusFilter = params.get('status') ?? ''
  const serviceFilter = params.get('service') ?? ''
  const query = params.get('q') ?? ''
  // A date typed by hand in the URL that is not YYYY-MM-DD is ignored
  const from = DATE_RE.test(params.get('from') ?? '') ? params.get('from') : ''
  const to = DATE_RE.test(params.get('to') ?? '') ? params.get('to') : ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  // Same check as the backend (400 "from must be before to"): not even sent
  const badRange = Boolean(from && to && from > to)

  const [search, setSearch] = useState(query)
  const debouncedSearch = useDebounce(search.trim(), 400)
  const [reload, setReload] = useState(0)
  // The answer is saved WITH the filters it belongs to (key): while the key
  // on screen differs from the newest one, the list is loading
  const [list, setList] = useState({ key: null, status: 'loading', items: [], meta: null, error: null })
  const key = `${page}|${statusFilter}|${serviceFilter}|${from}|${to}|${query}|${reload}`

  const updateParams = (changes) => {
    const next = new URLSearchParams(params)
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value)
      else next.delete(name)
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
    if (badRange) return undefined
    const controller = new AbortController()
    partnersApi
      .requests(
        {
          page,
          limit: PAGE_SIZE,
          ...(statusFilter && { status: statusFilter }),
          ...(serviceFilter && { service: serviceFilter }),
          ...(from && { from }),
          ...(to && { to }),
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
  }, [key, badRange, page, statusFilter, serviceFilter, from, to, query])

  // The old rows stay (dimmed) while the new filter loads
  const loading = !badRange && list.key !== key
  const filtered = Boolean(statusFilter || serviceFilter || query || from || to)
  const services = business.services ?? []
  const clearFilters = () => {
    setSearch('')
    setParams({}, { replace: true })
  }

  return (
    <div className={shared.page}>
      <PageHeader title="Jobs" subtitle="Every job your riders and mechanics accepted. Open one for the details." />

      <div className={shared.toolbar}>
        <div className={shared.search}>
          <i className="bi bi-search" aria-hidden="true" />
          <label htmlFor="partner-job-search" className="visually-hidden">
            Search jobs
          </label>
          <input
            id="partner-job-search"
            type="search"
            className="form-control"
            placeholder="Search by address, plate or car (e.g. G-9, ICT-4321)"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            maxLength={60}
          />
        </div>
        {services.length > 1 && (
          <div>
            <label htmlFor="partner-job-service" className="visually-hidden">
              Service
            </label>
            <select
              id="partner-job-service"
              className="form-select"
              value={serviceFilter}
              onChange={(event) => updateParams({ service: event.target.value, page: '' })}
            >
              <option value="">All services</option>
              {services.map((service) => (
                <option key={service.code} value={service.code}>
                  {service.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className={styles.dates}>
        <div>
          <label htmlFor="partner-job-from" className="d-block">
            From
          </label>
          <input
            id="partner-job-from"
            type="date"
            className={`form-control form-control-sm ${badRange ? 'is-invalid' : ''}`}
            value={from}
            max={to || undefined}
            onChange={(event) => updateParams({ from: event.target.value, page: '' })}
            aria-describedby={badRange ? 'partner-job-range' : undefined}
          />
        </div>
        <div>
          <label htmlFor="partner-job-to" className="d-block">
            To
          </label>
          <input
            id="partner-job-to"
            type="date"
            className={`form-control form-control-sm ${badRange ? 'is-invalid' : ''}`}
            value={to}
            min={from || undefined}
            onChange={(event) => updateParams({ to: event.target.value, page: '' })}
            aria-describedby={badRange ? 'partner-job-range' : undefined}
          />
        </div>
        {filtered && (
          <button type="button" className="btn btn-sm btn-link" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>
      {badRange && (
        <div id="partner-job-range" className="small text-danger" role="alert">
          The “From” date must be on or before the “To” date.
        </div>
      )}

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
        {badRange ? (
          <EmptyState icon="bi-calendar-x" title="Check the dates" message="Pick a “From” date before the “To” date." />
        ) : !loading && list.status === 'error' ? (
          <EmptyState
            tone="danger"
            icon="bi-wifi-off"
            title="Could not load the jobs"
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
              message="Try another word or date, or clear the filters."
              action={
                <button type="button" className="btn btn-outline-primary" onClick={clearFilters}>
                  Clear filters
                </button>
              }
            />
          ) : (
            <EmptyState
              icon="bi-clipboard"
              title="No jobs yet"
              message="When one of your providers accepts a job, it shows up here."
              action={
                <Link to="/partner/providers" className="btn btn-primary">
                  See my providers
                </Link>
              }
            />
          )
        ) : (
          <div style={{ opacity: loading ? 0.6 : 1, transition: 'opacity 0.2s' }}>
            {list.items.map((job) => (
              <Link
                key={job.id}
                to={`/partner/jobs/${job.id}`}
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
                    {formatDateTime(job.createdAt)} · <i className="bi bi-person-badge" aria-hidden="true" />{' '}
                    {job.provider?.name ?? '—'} · {job.vehicle.make} {job.vehicle.model} ({job.vehicle.plateNumber})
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

      {!badRange && (
        <Pagination
          meta={list.meta}
          page={page}
          onPage={(next) => updateParams({ page: String(next) })}
          disabled={loading}
          noun="jobs"
        />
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
