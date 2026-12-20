// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { SOCKET_EVENTS } from '../../api/socket'
import { STATUS_INFO } from '../../config/requestStatus'
import { badDateRange } from '../../config/listFilters'
import { useListPage } from '../../hooks/useListPage'
import { useSocketEvent } from '../../hooks/useSocket'
import { describeRange } from '../../utils/dateRange'
import { formatPKR, shortId } from '../../utils/format'
import { ActiveFilters } from '../ActiveFilters/ActiveFilters'
import { Avatar } from '../Avatar/Avatar'
import { DataTable, RowLink } from '../DataTable/DataTable'
import { DatePresets } from '../DatePresets/DatePresets'
import { EmptyState } from '../EmptyState/EmptyState'
import { FilterChips } from '../FilterChips/FilterChips'
import { ListToolbar, ListToolbarRow, SearchBox } from '../ListToolbar/ListToolbar'
import { PageHeader } from '../PageHeader/PageHeader'
import { Pagination } from '../Pagination/Pagination'
import { RelativeTime } from '../RelativeTime/RelativeTime'
import { RequestDrawer } from '../RequestDrawer/RequestDrawer'
import { ServiceIcon } from '../ServiceIcon/ServiceIcon'
import { StatusBadge } from '../StatusBadge/StatusBadge'
import styles from './RequestList.module.scss'

// The sorts GET /requests/my, /providers/me/jobs, /partners/me/requests and
// /admin/requests accept (backend REQUEST_SORTS, a whitelist)
const SORTS = ['createdAt', 'status', 'price', 'service', 'customer', 'provider']

// UI round "professional tables": the request/job list of all four portals.
//   admin     /admin/requests     every booking (+ service filter, CSV)
//   customer  /customer/requests  my bookings
//   provider  /provider/jobs      the jobs I accepted
//   partner   /partner/jobs       my riders' and mechanics' jobs
// The pages only say what differs (title, API call, chips, who is shown);
// filters, sorting, live updates and the drawer are the same everywhere.
export function RequestList({
  role,
  fetch,
  title,
  subtitle,
  actions,
  chips,
  people = [],
  extraFilters = [],
  searchPlaceholder,
  noun = 'requests',
  emptyState,
}) {
  const list = useListPage({
    filters: ['status', 'from', 'to', ...extraFilters.map((filter) => filter.name)],
    sorts: SORTS.filter((sort) => !['customer', 'provider'].includes(sort) || people.includes(sort)),
    fetch,
    invalid: badDateRange,
  })
  const { values, search } = list

  // LIVE: request:status reaches every list that shows the request (the
  // customer's, the provider's, the partner owner's, every admin's). A new
  // booking is an event too (SEARCHING), so it slides in at the top.
  useSocketEvent(SOCKET_EVENTS.REQUEST_STATUS, list.refreshSoon)

  const statusLabel = chips.find((chip) => chip.value === values.status)?.label ?? STATUS_INFO[values.status]?.label
  const activeFilters = [
    values.status && { key: 'status', label: `Status: ${statusLabel}`, onRemove: () => list.update({ status: '' }) },
    search.query && {
      key: 'q',
      label: `“${search.query}”`,
      onRemove: () => {
        search.clear()
        list.update({ q: '' })
      },
    },
    (values.from || values.to) && {
      key: 'date',
      label: describeRange(values.from, values.to),
      onRemove: () => list.update({ from: '', to: '' }),
    },
    ...extraFilters
      .filter((filter) => values[filter.name])
      .map((filter) => ({
        key: filter.name,
        label: `${filter.label}: ${filter.options.find((option) => option.value === values[filter.name])?.label ?? values[filter.name]}`,
        onRemove: () => list.update({ [filter.name]: '' }),
      })),
  ].filter(Boolean)

  const columns = [
    {
      key: 'request',
      label: noun === 'jobs' ? 'Job' : 'Request',
      sort: 'service',
      skeleton: 'media',
      card: 'title',
      render: (row) => (
        <div className={styles.main}>
          <ServiceIcon code={row.service.code} size={30} />
          <div className={styles.mainText}>
            <RowLink to={list.hrefFor(row.id)}>
              {row.service.name} <span className={styles.shortId}>{shortId(row.id)}</span>
            </RowLink>
            <div className={styles.sub}>
              {row.vehicle.make} {row.vehicle.model} · {row.address}
            </div>
          </div>
        </div>
      ),
    },
    people.includes('customer') && {
      key: 'customer',
      label: 'Customer',
      sort: 'customer',
      hideBelow: 'lg',
      render: (row) => <Person name={row.customer?.name} />,
    },
    people.includes('provider') && {
      key: 'provider',
      label: 'Provider',
      sort: 'provider',
      hideBelow: people.includes('customer') ? 'xl' : 'lg',
      render: (row) => <Person name={row.provider?.name} sub={row.partner?.businessName} />,
    },
    {
      key: 'status',
      label: 'Status',
      sort: 'status',
      skeleton: 'badge',
      card: 'aside',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'price',
      label: 'Price',
      sort: 'price',
      sortFirst: 'desc',
      align: 'end',
      render: (row) => (
        <span className="text-nowrap">
          {formatPKR(row.finalPrice ?? row.priceEstimate)}
          {row.finalPrice === null && <span className={styles.estimate}>estimate</span>}
        </span>
      ),
    },
    {
      key: 'created',
      label: 'Created',
      sort: 'createdAt',
      sortFirst: 'desc',
      hideBelow: 'md',
      render: (row) => <RelativeTime iso={row.createdAt} />,
    },
  ].filter(Boolean)

  const empty = list.list.error ? (
    <EmptyState
      tone="danger"
      icon="bi-wifi-off"
      title={`Could not load the ${noun}`}
      message={list.list.error}
      action={
        <button type="button" className="btn btn-outline-primary" onClick={list.list.reload}>
          Try again
        </button>
      }
    />
  ) : list.filtered ? (
    <EmptyState
      icon="bi-search"
      title={`No ${noun} match`}
      message={
        list.problem
          ? '“From” must be on or before “To”.'
          : 'Try another status, word or date range, or clear the filters.'
      }
      action={
        <button type="button" className="btn btn-outline-primary" onClick={list.clearAll}>
          Clear all filters
        </button>
      }
    />
  ) : (
    emptyState
  )

  return (
    <div className={styles.page}>
      <PageHeader title={title} subtitle={subtitle} actions={typeof actions === 'function' ? actions(list) : actions} />

      <ListToolbar label={`Filter ${noun}`}>
        <ListToolbarRow>
          <SearchBox
            id={`${role.toLowerCase()}-${noun}-search`}
            label={`Search ${noun}`}
            value={search.text}
            onChange={search.setText}
            placeholder={searchPlaceholder}
          />
          {extraFilters.map((filter) => (
            <select
              key={filter.name}
              className="form-select"
              aria-label={filter.label}
              value={values[filter.name]}
              onChange={(event) => list.update({ [filter.name]: event.target.value })}
            >
              <option value="">{filter.allLabel}</option>
              {filter.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ))}
          <DatePresets
            from={values.from}
            to={values.to}
            onChange={(range) => list.update(range)}
            badRange={Boolean(list.problem)}
          />
        </ListToolbarRow>
        <ListToolbarRow scroll>
          <FilterChips
            label="Filter by status"
            options={chips}
            value={values.status}
            onChange={(status) => list.update({ status })}
            counts={list.counts}
          />
        </ListToolbarRow>
        <ActiveFilters items={activeFilters} onClearAll={list.clearAll} />
      </ListToolbar>

      <DataTable
        caption={title}
        openLabel="Select a row to see its details"
        columns={columns}
        rows={list.rows}
        sort={list.sort}
        order={list.order}
        onSort={list.setSort}
        onOpen={(row) => list.openRow(row.id)}
        selectedId={list.selectedId}
        freshIds={list.freshIds}
        loading={list.loading}
        busy={list.busy}
        bodyKey={list.bodyKey}
        empty={empty}
        skeletonRows={Math.min(list.limit, 10)}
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

      <RequestDrawer id={list.selectedId} role={role} onClose={list.closeDrawer} onChanged={list.refreshSoon} />
    </div>
  )
}

function Person({ name, sub }) {
  if (!name) return <span className={styles.none}>—</span>
  return (
    <span className={styles.person}>
      <Avatar name={name} size="sm" />
      <span className={styles.personText}>
        <span className={styles.personName}>{name}</span>
        {sub && <span className={styles.sub}>{sub}</span>}
      </span>
    </span>
  )
}
