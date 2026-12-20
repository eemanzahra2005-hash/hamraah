// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/adminApi'
import { getErrorMessage } from '../../api/errors'
import { ActiveFilters } from '../../components/ActiveFilters/ActiveFilters'
import { Avatar } from '../../components/Avatar/Avatar'
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal'
import { DataTable, RowLink } from '../../components/DataTable/DataTable'
import { Drawer, DrawerFacts, DrawerSection } from '../../components/Drawer/Drawer'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { FilterChips } from '../../components/FilterChips/FilterChips'
import { ListToolbar, ListToolbarRow, SearchBox } from '../../components/ListToolbar/ListToolbar'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Pagination } from '../../components/Pagination/Pagination'
import { RelativeTime } from '../../components/RelativeTime/RelativeTime'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { ROLE_INFO } from '../../config/roles'
import { selectCurrentUser } from '../../features/auth/authSlice'
import { useListPage, useSelectedRow } from '../../hooks/useListPage'
import { useToast } from '../../hooks/useToast'
import { csvFileName, downloadCsv, fetchAllPages, toCsv } from '../../utils/csv'
import { formatDateTime } from '../../utils/format'
import styles from './Admin.module.scss'

// Role chips; the counts come from GET /api/users (counts by role, with the
// search applied: "Providers 3" = 3 providers match the search)
const ROLE_CHIPS = [
  { value: '', label: 'All' },
  { value: 'CUSTOMER', label: 'Customers', icon: ROLE_INFO.CUSTOMER.icon },
  { value: 'PROVIDER', label: 'Providers', icon: ROLE_INFO.PROVIDER.icon },
  { value: 'PARTNER', label: 'Partners', icon: ROLE_INFO.PARTNER.icon },
  { value: 'ADMIN', label: 'Admins', icon: ROLE_INFO.ADMIN.icon },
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

// Day 11: /admin/users. GET /api/users?role=&search=&sort=&order=&page=&limit=
// and PATCH /api/users/:id/status { isActive } to block or unblock.
// Blocking also logs the user out (the backend clears their refresh token,
// and JwtAuthGuard refuses the old access token on the next call).
// UI round "professional tables": role chips with counts, sortable columns
// (name, email, role, joined), and a click opens the user in a side drawer
// (?id=). A link to a user who is not on this page (Ctrl+K palette) loads
// them with the new GET /api/users/:id.
export default function UsersPage() {
  const toast = useToast()
  const me = useSelector(selectCurrentUser)
  const list = useListPage({
    filters: ['role'],
    sorts: ['createdAt', 'name', 'email', 'role'],
    fetch: adminApi.users,
  })
  const selected = useSelectedRow(list, adminApi.user)
  const [toggle, setToggle] = useState(null) // the user to block / unblock
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState(false)
  const { values, search } = list

  const confirmToggle = async () => {
    setSaving(true)
    try {
      const saved = await adminApi.setUserStatus(toggle.id, !toggle.isActive)
      toast.success(`${saved.name} is ${saved.isActive ? 'active again' : 'blocked and logged out'}.`)
      setToggle(null)
      list.list.refresh()
      selected.refresh()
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
      const filters = { ...list.query }
      delete filters.page
      delete filters.limit
      const all = await fetchAllPages((paging) => adminApi.users({ ...filters, ...paging }))
      downloadCsv(csvFileName(values.role ? `${values.role.toLowerCase()}s` : 'users'), toCsv(all, CSV_COLUMNS))
      toast.success(`Exported ${all.length} users.`)
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setExporting(false)
    }
  }

  const blockButton = (user, size = 'sm') => (
    <button
      type="button"
      className={`btn ${size === 'sm' ? 'btn-sm' : ''} ${user.isActive ? 'btn-outline-danger' : 'btn-outline-success'}`}
      onClick={() => setToggle(user)}
      disabled={user.id === me?.id}
      title={user.id === me?.id ? 'You cannot block your own account' : undefined}
      aria-label={`${user.isActive ? 'Block' : 'Unblock'} ${user.name}`}
    >
      {user.isActive ? 'Block' : 'Unblock'}
    </button>
  )

  const columns = [
    {
      key: 'user',
      label: 'User',
      sort: 'name',
      skeleton: 'media',
      card: 'title',
      render: (user) => (
        <div className="d-flex align-items-center gap-2 min-w-0">
          <Avatar name={user.name} />
          <div className="min-w-0">
            <RowLink to={list.hrefFor(user.id)} className="d-block text-truncate">
              {user.name}
            </RowLink>
            <div className="small text-muted-hm text-truncate">{user.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'Role',
      sort: 'role',
      render: (user) => (
        <span className="text-nowrap">
          <i className={`bi ${ROLE_INFO[user.role]?.icon} me-1 text-primary`} aria-hidden="true" />
          {ROLE_INFO[user.role]?.label ?? user.role}
        </span>
      ),
    },
    { key: 'phone', label: 'Phone', hideBelow: 'lg', render: (user) => user.phone },
    {
      key: 'joined',
      label: 'Joined',
      sort: 'createdAt',
      sortFirst: 'desc',
      hideBelow: 'md',
      render: (user) => <RelativeTime iso={user.createdAt} />,
    },
    {
      key: 'status',
      label: 'Status',
      skeleton: 'badge',
      card: 'aside',
      render: (user) => <ActiveBadge active={user.isActive} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      hideLabel: true,
      align: 'end',
      card: false,
      render: (user) => blockButton(user),
    },
  ]

  const activeFilters = [
    values.role && {
      key: 'role',
      label: `Role: ${ROLE_CHIPS.find((chip) => chip.value === values.role)?.label ?? values.role}`,
      onRemove: () => list.update({ role: '' }),
    },
    search.query && {
      key: 'q',
      label: `“${search.query}”`,
      onRemove: () => {
        search.clear()
        list.update({ q: '' })
      },
    },
  ].filter(Boolean)

  const user = selected.row

  return (
    <div className={styles.listPage}>
      <PageHeader
        title="Users"
        subtitle="Every account on Hamraah. Block an account to log it out and stop it from signing in."
        actions={
          <LoadingButton variant="outline-primary" loading={exporting} onClick={exportCsv} disabled={!list.meta?.total}>
            <i className="bi bi-download me-1" aria-hidden="true" /> Export CSV
          </LoadingButton>
        }
      />

      <ListToolbar label="Filter users">
        <ListToolbarRow>
          <SearchBox
            id="user-search"
            label="Search users"
            value={search.text}
            onChange={search.setText}
            placeholder="Name, email or phone"
          />
        </ListToolbarRow>
        <ListToolbarRow scroll>
          <FilterChips
            label="Filter by role"
            options={ROLE_CHIPS}
            value={values.role}
            onChange={(role) => list.update({ role })}
            counts={list.counts}
          />
        </ListToolbarRow>
        <ActiveFilters items={activeFilters} onClearAll={list.clearAll} />
      </ListToolbar>

      <DataTable
        caption="Users"
        openLabel="Select a row to see the account"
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
              icon="bi-wifi-off"
              title="Could not load the users"
              message={list.list.error}
              action={
                <button type="button" className="btn btn-outline-primary" onClick={list.list.reload}>
                  Try again
                </button>
              }
            />
          ) : (
            <EmptyState
              icon="bi-search"
              title="No users match"
              message="Try another name or role."
              action={
                <button type="button" className="btn btn-outline-primary" onClick={list.clearAll}>
                  Clear all filters
                </button>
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
        noun="users"
        pageSize={list.limit}
        onPageSize={list.setLimit}
      />

      <Drawer
        open={selected.open}
        onClose={list.closeDrawer}
        title={user?.name ?? 'User'}
        subtitle={user?.email}
        media={user ? <Avatar name={user.name} size="lg" /> : <Skeleton circle width={48} height={48} />}
        badge={user && <ActiveBadge active={user.isActive} />}
        footer={
          user && (
            <>
              {user.role !== 'ADMIN' && (
                <Link to={`/admin/requests?q=${encodeURIComponent(user.name)}`} className="btn btn-primary">
                  <i className="bi bi-clock-history me-1" aria-hidden="true" /> Their requests
                </Link>
              )}
              {blockButton(user, 'md')}
            </>
          )
        }
      >
        {selected.error ? (
          <EmptyState
            compact
            tone="danger"
            icon="bi-person-x"
            title="Could not load this user"
            message={selected.error}
          />
        ) : !user ? (
          <SkeletonText lines={6} />
        ) : (
          <>
            <DrawerFacts
              items={[
                {
                  label: 'Role',
                  value: (
                    <>
                      <i className={`bi ${ROLE_INFO[user.role]?.icon} me-1 text-primary`} aria-hidden="true" />
                      {ROLE_INFO[user.role]?.label ?? user.role}
                    </>
                  ),
                },
                { label: 'City', value: user.city },
                { label: 'Email', value: <a href={`mailto:${user.email}`}>{user.email}</a>, wide: true },
                { label: 'Phone', value: user.phone && <a href={`tel:${user.phone}`}>{user.phone}</a> },
                { label: 'Joined', value: <RelativeTime iso={user.createdAt} focusable /> },
                { label: 'Last change', value: formatDateTime(user.updatedAt) },
                { label: 'User id', value: <span className="font-monospace small">{user.id}</span>, wide: true },
              ]}
            />
            <DrawerSection title="Access" icon="bi-shield-lock">
              <p className="small text-muted-hm mb-0">
                {user.isActive
                  ? 'Blocking logs them out at once and stops them from signing in. A partner’s business disappears from the customer map.'
                  : 'This account is blocked. Unblock it to let them sign in again.'}
              </p>
            </DrawerSection>
          </>
        )}
      </Drawer>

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
