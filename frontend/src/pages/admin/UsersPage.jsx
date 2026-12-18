// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { adminApi } from '../../api/adminApi'
import { getErrorMessage } from '../../api/errors'
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { Modal } from '../../components/Modal/Modal'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Pagination } from '../../components/Pagination/Pagination'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { ROLE_INFO } from '../../config/roles'
import { selectCurrentUser } from '../../features/auth/authSlice'
import { useToast } from '../../hooks/useToast'
import { csvFileName, downloadCsv, fetchAllPages, toCsv } from '../../utils/csv'
import { formatDateTime, initials } from '../../utils/format'
import shared from '../customer/Customer.module.scss'
import styles from './Admin.module.scss'
import { useKeyedFetch, useSearchBox, useUrlFilters } from './adminHooks'

const PAGE_SIZE = 15
const ROLE_FILTERS = [
  { value: '', label: 'All' },
  { value: 'CUSTOMER', label: 'Customers' },
  { value: 'PROVIDER', label: 'Providers' },
  { value: 'PARTNER', label: 'Partners' },
  { value: 'ADMIN', label: 'Admins' },
]

// The columns of the CSV file (client-side export)
const CSV_COLUMNS = [
  { label: 'Name', value: (user) => user.name },
  { label: 'Email', value: (user) => user.email },
  { label: 'Phone', value: (user) => user.phone },
  { label: 'Role', value: (user) => user.role },
  { label: 'City', value: (user) => user.city },
  { label: 'Status', value: (user) => (user.isActive ? 'Active' : 'Blocked') },
  { label: 'Joined', value: (user) => user.createdAt },
]

// Day 11: /admin/users. GET /api/users?role=&search=&page=&limit= (Day 2)
// and PATCH /api/users/:id/status { isActive } to block or unblock.
// Blocking also logs the user out (the backend clears their refresh token,
// and JwtAuthGuard refuses the old access token on the next call).
export default function UsersPage() {
  const toast = useToast()
  const me = useSelector(selectCurrentUser)
  const { get, update, page } = useUrlFilters()
  const role = get('role')
  const search = useSearchBox(get, update)
  const query = search.query
  const [details, setDetails] = useState(null)
  const [toggle, setToggle] = useState(null) // the user to block / unblock
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState(false)

  const params = { ...(role && { role }), ...(query && { search: query }) }
  const list = useKeyedFetch(`${role}|${query}|${page}`, (signal) =>
    adminApi.users({ ...params, page, limit: PAGE_SIZE }, signal),
  )
  const shown = list.data ?? list.previous
  const rows = shown?.data ?? []

  const confirmToggle = async () => {
    setSaving(true)
    try {
      const saved = await adminApi.setUserStatus(toggle.id, !toggle.isActive)
      toast.success(`${saved.name} is ${saved.isActive ? 'active again' : 'blocked and logged out'}.`)
      if (details?.id === saved.id) setDetails(saved)
      setToggle(null)
      list.reload()
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  // Every page of the CURRENT filter (100 rows per call), then one CSV file
  const exportCsv = async () => {
    setExporting(true)
    try {
      const all = await fetchAllPages((paging) => adminApi.users({ ...params, ...paging }))
      downloadCsv(csvFileName(role ? `${role.toLowerCase()}s` : 'users'), toCsv(all, CSV_COLUMNS))
      toast.success(`Exported ${all.length} users.`)
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className={shared.page}>
      <PageHeader
        title="Users"
        subtitle="Every account on Hamraah. Block an account to log it out and stop it from signing in."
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

      <div className={shared.toolbar}>
        <div className={shared.search}>
          <i className="bi bi-search" aria-hidden="true" />
          <label htmlFor="user-search" className="visually-hidden">
            Search users
          </label>
          <input
            id="user-search"
            type="search"
            className="form-control"
            placeholder="Name, email or phone"
            value={search.text}
            onChange={(event) => search.setText(event.target.value)}
            maxLength={100}
          />
        </div>
      </div>
      <div className={shared.pills} role="group" aria-label="Filter by role">
        {ROLE_FILTERS.map((filter) => (
          <button
            key={filter.value || 'all'}
            type="button"
            className={`${shared.pill} ${role === filter.value ? shared.pillActive : ''}`}
            aria-pressed={role === filter.value}
            onClick={() => update({ role: filter.value })}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden" aria-busy={list.loading}>
        {list.error ? (
          <EmptyState
            tone="danger"
            icon="bi-wifi-off"
            title="Could not load the users"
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
            icon="bi-search"
            title="No users match"
            message="Try another name or role."
            action={
              <button
                type="button"
                className="btn btn-outline-primary"
                onClick={() => {
                  search.clear()
                  update({ role: '', q: '' })
                }}
              >
                Clear filters
              </button>
            }
          />
        ) : (
          <div className="table-responsive" style={{ opacity: list.loading ? 0.6 : 1, transition: 'opacity 0.2s' }}>
            <table className={`table table-hover ${styles.table}`}>
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Role</th>
                  <th scope="col" className="d-none d-lg-table-cell">
                    Phone
                  </th>
                  <th scope="col" className="d-none d-md-table-cell">
                    Joined
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-end">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="d-flex align-items-center gap-2 min-w-0">
                        <span className={styles.avatar} aria-hidden="true">
                          {initials(user.name)}
                        </span>
                        <div className="min-w-0">
                          <div className="fw-semibold text-truncate">{user.name}</div>
                          <div className="small text-muted-hm text-truncate">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <i className={`bi ${ROLE_INFO[user.role]?.icon} me-1 text-primary`} aria-hidden="true" />
                      {ROLE_INFO[user.role]?.label ?? user.role}
                    </td>
                    <td className="d-none d-lg-table-cell">{user.phone}</td>
                    <td className="d-none d-md-table-cell small">{formatDateTime(user.createdAt)}</td>
                    <td>
                      <ActiveBadge active={user.isActive} />
                    </td>
                    <td className="text-end text-nowrap">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary me-1"
                        onClick={() => setDetails(user)}
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${user.isActive ? 'btn-outline-danger' : 'btn-outline-success'}`}
                        onClick={() => setToggle(user)}
                        disabled={user.id === me?.id}
                        title={user.id === me?.id ? 'You cannot block your own account' : undefined}
                      >
                        {user.isActive ? 'Block' : 'Unblock'}
                      </button>
                    </td>
                  </tr>
                ))}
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
        noun="users"
      />

      <Modal
        show={Boolean(details)}
        title={details?.name ?? ''}
        icon="bi-person-vcard"
        onClose={() => setDetails(null)}
      >
        {details && (
          <dl className={styles.facts}>
            <Fact label="Role" value={ROLE_INFO[details.role]?.label ?? details.role} />
            <Fact label="Status" value={<ActiveBadge active={details.isActive} />} />
            <Fact label="Email" value={details.email} wide />
            <Fact label="Phone" value={details.phone} />
            <Fact label="City" value={details.city} />
            <Fact label="Joined" value={formatDateTime(details.createdAt)} />
            <Fact label="Last change" value={formatDateTime(details.updatedAt)} />
            <Fact label="User id" value={<span className={shared.mono}>{details.id}</span>} wide />
          </dl>
        )}
      </Modal>

      <ConfirmModal
        show={Boolean(toggle)}
        title={toggle?.isActive ? `Block ${toggle?.name}?` : `Unblock ${toggle?.name}?`}
        message={
          toggle?.isActive
            ? 'They are logged out at once and cannot sign in until you unblock them. A partner’s business disappears from the customer map.'
            : 'They can sign in and use Hamraah again.'
        }
        icon={toggle?.isActive ? 'bi-slash-circle' : 'bi-unlock-fill'}
        variant={toggle?.isActive ? 'danger' : 'success'}
        confirmLabel={toggle?.isActive ? 'Block' : 'Unblock'}
        loading={saving}
        onConfirm={confirmToggle}
        onCancel={() => setToggle(null)}
      />
    </div>
  )
}

function ActiveBadge({ active }) {
  return active ? (
    <span className="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle">
      Active
    </span>
  ) : (
    <span className="badge rounded-pill bg-danger-subtle text-danger-emphasis border border-danger-subtle">
      Blocked
    </span>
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

function TableSkeleton() {
  return (
    <div className="p-3 d-flex flex-column gap-3" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="d-flex align-items-center gap-3">
          <Skeleton circle width={40} height={40} />
          <Skeleton width="30%" height={14} />
          <Skeleton width="15%" height={14} />
          <Skeleton width="20%" height={14} className="ms-auto" />
        </div>
      ))}
    </div>
  )
}
