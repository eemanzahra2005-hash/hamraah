// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { adminApi } from '../../api/adminApi'
import { getErrorMessage } from '../../api/errors'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Pagination } from '../../components/Pagination/Pagination'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { StatusBadge } from '../../components/StatusBadge/StatusBadge'
import { STATUS_FLOW, STATUS_INFO } from '../../config/requestStatus'
import { serviceStyle } from '../../config/services'
import { useToast } from '../../hooks/useToast'
import { csvFileName, downloadCsv, fetchAllPages, toCsv } from '../../utils/csv'
import { formatDateTime, formatPKR, pktToday, shortId } from '../../utils/format'
import shared from '../customer/Customer.module.scss'
import styles from './Admin.module.scss'
import { useKeyedFetch, useSearchBox, useUrlFilters } from './adminHooks'

const PAGE_SIZE = 15
const STATUSES = [...STATUS_FLOW, 'CANCELLED']

// The columns of the CSV file (client-side export of the CURRENT filter)
const CSV_COLUMNS = [
  { label: 'Request id', value: (row) => row.id },
  { label: 'Created', value: (row) => row.createdAt },
  { label: 'Status', value: (row) => row.status },
  { label: 'Service', value: (row) => row.service.name },
  { label: 'Customer', value: (row) => row.customer?.name },
  { label: 'Provider', value: (row) => row.provider?.name },
  { label: 'Business', value: (row) => row.partner?.businessName },
  { label: 'Vehicle', value: (row) => `${row.vehicle.make} ${row.vehicle.model}` },
  { label: 'Plate', value: (row) => row.vehicle.plateNumber },
  { label: 'Address', value: (row) => row.address },
  { label: 'City', value: (row) => row.city },
  { label: 'Estimate (PKR)', value: (row) => row.priceEstimate },
  { label: 'Final price (PKR)', value: (row) => row.finalPrice },
  { label: 'Cancellation fee (PKR)', value: (row) => row.cancellationFee },
  { label: 'Fuel receipt', value: (row) => row.receiptStatus },
  { label: 'Completed', value: (row) => row.completedAt },
  { label: 'Cancelled', value: (row) => row.cancelledAt },
]

// Day 11: /admin/requests. Every request on Hamraah.
// GET /api/admin/requests?status=&service=&from=&to=&search=&page=&limit=
// (from/to are added on Day 11 through QueryJobsDto). The filters live in
// the URL, so the Back button from a request comes back to the same list.
export default function RequestsPage() {
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const { get, update, page } = useUrlFilters()
  const status = get('status')
  const service = get('service')
  const from = get('from')
  const to = get('to')
  const search = useSearchBox(get, update)
  const query = search.query
  const [exporting, setExporting] = useState(false)

  const services = useKeyedFetch('services', (signal) => adminApi.serviceTypes(signal))
  const params = {
    ...(status && { status }),
    ...(service && { service }),
    ...(from && { from }),
    ...(to && { to }),
    ...(query && { search: query }),
  }
  const list = useKeyedFetch(`${status}|${service}|${from}|${to}|${query}|${page}`, (signal) =>
    adminApi.requests({ ...params, page, limit: PAGE_SIZE }, signal),
  )
  const shown = list.data ?? list.previous
  const rows = shown?.data ?? []
  const filtered = Boolean(status || service || from || to || query)
  const today = pktToday()

  // The detail page gets the current filters, for its "Back" link
  const open = (id) => navigate(`/admin/requests/${id}`, { state: { back: location.search } })

  const clearFilters = () => {
    search.clear()
    update({ status: '', service: '', from: '', to: '', q: '' })
  }

  const exportCsv = async () => {
    setExporting(true)
    try {
      const all = await fetchAllPages((paging) => adminApi.requests({ ...params, ...paging }))
      downloadCsv(csvFileName('requests'), toCsv(all, CSV_COLUMNS))
      toast.success(`Exported ${all.length} requests.`)
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className={shared.page}>
      <PageHeader
        title="Requests"
        subtitle="Every booking on Hamraah. Open one for its timeline, the offers sent and the cancel button."
        actions={
          <LoadingButton
            variant="outline-primary"
            loading={exporting}
            onClick={exportCsv}
            disabled={!shown?.meta?.total}
          >
            <i className="bi bi-download me-1" aria-hidden="true" /> Export CSV
          </LoadingButton>
        }
      />

      <div className={`card card-body ${styles.filters}`}>
        <div className={styles.filterWide}>
          <label htmlFor="request-search">Search</label>
          <input
            id="request-search"
            type="search"
            className="form-control"
            placeholder="Service, address, plate, make or model"
            value={search.text}
            onChange={(event) => search.setText(event.target.value)}
            maxLength={60}
          />
        </div>
        <div>
          <label htmlFor="request-status">Status</label>
          <select
            id="request-status"
            className="form-select"
            value={status}
            onChange={(event) => update({ status: event.target.value })}
          >
            <option value="">All statuses</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {STATUS_INFO[value].label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="request-service">Service</label>
          <select
            id="request-service"
            className="form-select"
            value={service}
            onChange={(event) => update({ service: event.target.value })}
          >
            <option value="">All services</option>
            {(services.data ?? []).map((type) => (
              <option key={type.code} value={type.code}>
                {type.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="request-from">From</label>
          <input
            id="request-from"
            type="date"
            className="form-control"
            value={from}
            max={to || today}
            onChange={(event) => update({ from: event.target.value })}
          />
        </div>
        <div>
          <label htmlFor="request-to">To</label>
          <input
            id="request-to"
            type="date"
            className="form-control"
            value={to}
            min={from || undefined}
            max={today}
            onChange={(event) => update({ to: event.target.value })}
          />
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => update({ from: today, to: today })}
            aria-pressed={from === today && to === today}
          >
            Today
          </button>
          {filtered && (
            <button type="button" className="btn btn-link px-1" onClick={clearFilters}>
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="card overflow-hidden" aria-busy={list.loading}>
        {list.error ? (
          <EmptyState
            tone="danger"
            icon="bi-exclamation-triangle"
            title="Could not load the requests"
            message={list.error}
            action={
              <button type="button" className="btn btn-outline-primary" onClick={list.reload}>
                Try again
              </button>
            }
          />
        ) : !shown ? (
          <TableSkeleton />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={filtered ? 'bi-search' : 'bi-inbox'}
            title={filtered ? 'No requests match' : 'No requests yet'}
            message={filtered ? 'Try another status, service or date.' : 'Bookings appear here as customers make them.'}
            action={
              filtered && (
                <button type="button" className="btn btn-outline-primary" onClick={clearFilters}>
                  Clear filters
                </button>
              )
            }
          />
        ) : (
          <div className="table-responsive" style={{ opacity: list.loading ? 0.6 : 1, transition: 'opacity 0.2s' }}>
            <table className={`table table-hover ${styles.table}`}>
              <thead>
                <tr>
                  <th scope="col">Request</th>
                  <th scope="col" className="d-none d-md-table-cell">
                    Customer
                  </th>
                  <th scope="col" className="d-none d-lg-table-cell">
                    Provider
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-end">
                    Price
                  </th>
                  <th scope="col" className="d-none d-xl-table-cell">
                    Created
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const look = serviceStyle(row.service.code)
                  return (
                    // The whole row is clickable for the mouse; the link in
                    // the first cell is the keyboard / screen-reader way in
                    <tr key={row.id} className={styles.clickRow} onClick={() => open(row.id)}>
                      <td>
                        <div className="d-flex align-items-center gap-2 min-w-0">
                          <i className={`bi ${look.icon} fs-5`} style={{ color: look.color }} aria-hidden="true" />
                          <div className="min-w-0">
                            <Link
                              to={`/admin/requests/${row.id}`}
                              state={{ back: location.search }}
                              className="fw-semibold text-decoration-none"
                              onClick={(event) => event.stopPropagation()}
                            >
                              {row.service.name} <span className={shared.mono}>{shortId(row.id)}</span>
                            </Link>
                            <div className="small text-muted-hm text-truncate" style={{ maxWidth: '22rem' }}>
                              {row.address}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="d-none d-md-table-cell">{row.customer?.name}</td>
                      <td className="d-none d-lg-table-cell">
                        {row.provider?.name ?? <span className="text-muted-hm">—</span>}
                        {row.partner && <div className="small text-muted-hm">{row.partner.businessName}</div>}
                      </td>
                      <td>
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="text-end text-nowrap">
                        {formatPKR(row.finalPrice ?? row.priceEstimate)}
                        {row.finalPrice === null && <div className="small text-muted-hm">estimate</div>}
                      </td>
                      <td className="d-none d-xl-table-cell small text-nowrap">{formatDateTime(row.createdAt)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination
        meta={shown?.meta}
        page={page}
        onPage={(next) => update({ page: next })}
        disabled={list.loading}
        noun="requests"
      />
    </div>
  )
}

function TableSkeleton() {
  return (
    <div className="p-3 d-flex flex-column gap-3" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="d-flex align-items-center gap-3">
          <Skeleton circle width={32} height={32} />
          <Skeleton width="35%" height={14} />
          <Skeleton width="15%" height={14} />
          <Skeleton width="12%" height={14} className="ms-auto" />
        </div>
      ))}
    </div>
  )
}
