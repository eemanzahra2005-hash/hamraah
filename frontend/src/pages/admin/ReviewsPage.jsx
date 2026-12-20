// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/adminApi'
import { ActiveFilters } from '../../components/ActiveFilters/ActiveFilters'
import { Avatar } from '../../components/Avatar/Avatar'
import { DataTable, RowLink } from '../../components/DataTable/DataTable'
import { Drawer, DrawerFacts, DrawerPerson, DrawerSection } from '../../components/Drawer/Drawer'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { FilterChips } from '../../components/FilterChips/FilterChips'
import { ListToolbar, ListToolbarRow } from '../../components/ListToolbar/ListToolbar'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Pagination } from '../../components/Pagination/Pagination'
import { Stars } from '../../components/RatingInput/RatingInput'
import { RelativeTime } from '../../components/RelativeTime/RelativeTime'
import { ServiceIcon } from '../../components/ServiceIcon/ServiceIcon'
import { SkeletonText } from '../../components/Skeleton/Skeleton'
import { useListPage, useSelectedRow } from '../../hooks/useListPage'
import { formatDateTime, shortId } from '../../utils/format'
import styles from './Admin.module.scss'

// Star chips; the counts come from the API (by rating, with "flagged" applied)
const RATING_CHIPS = [
  { value: '', label: 'All' },
  { value: '5', label: '5 ★', dot: 'success' },
  { value: '4', label: '4 ★', dot: 'success' },
  { value: '3', label: '3 ★', dot: 'warning' },
  { value: '2', label: '2 ★', dot: 'danger' },
  { value: '1', label: '1 ★', dot: 'danger' },
]

// Day 11: /admin/reviews. Every customer review, newest first.
// GET /api/admin/reviews?rating=&flagged=&page=&limit= (Day 11).
// "Flagged providers only": Day 5 flags a provider whose average falls
// below 3.0 after 5 reviews (they stop getting offers until checked), so
// the admin reads exactly the reviews behind a flag.
// UI round "professional tables": star chips with counts, a table (cards on
// a phone), and the review in a side drawer with a link to its job.
export default function ReviewsPage() {
  const list = useListPage({ filters: ['rating', 'flagged'], fetch: adminApi.reviews })
  const selected = useSelectedRow(list)
  const { values } = list
  const flagged = values.flagged === 'true'

  const columns = [
    {
      key: 'review',
      label: 'Review',
      grow: false, // the comment takes the free width instead
      skeleton: 'media',
      card: 'title',
      render: (review) => (
        <div className="d-flex align-items-center gap-2 min-w-0">
          <Avatar name={review.customer.name} />
          <div className="min-w-0">
            <RowLink to={list.hrefFor(review.id)} className="d-block text-truncate">
              {review.customer.name}
            </RowLink>
            <div className="small text-muted-hm text-truncate">
              rated {review.provider.name}
              {review.provider.isFlagged && <FlagBadge />}
            </div>
          </div>
        </div>
      ),
    },
    { key: 'rating', label: 'Rating', card: 'aside', render: (review) => <Stars value={review.rating} /> },
    {
      key: 'comment',
      label: 'Comment',
      grow: true,
      hideBelow: 'lg',
      render: (review) =>
        review.comment ? (
          <span className={styles.clamp}>“{review.comment}”</span>
        ) : (
          <span className="small text-muted-hm">No comment</span>
        ),
    },
    {
      key: 'job',
      label: 'Job',
      hideBelow: 'xl',
      render: (review) => (
        <span className="d-inline-flex align-items-center gap-2 text-nowrap">
          <ServiceIcon code={review.request.service.code} size={22} />
          {review.request.service.name} <span className="small text-muted-hm">{shortId(review.request.id)}</span>
        </span>
      ),
    },
    { key: 'date', label: 'Date', hideBelow: 'md', render: (review) => <RelativeTime iso={review.createdAt} /> },
  ]

  const activeFilters = [
    values.rating && { key: 'rating', label: `${values.rating} ★ only`, onRemove: () => list.update({ rating: '' }) },
    flagged && { key: 'flagged', label: 'Flagged providers', onRemove: () => list.update({ flagged: '' }) },
  ].filter(Boolean)

  const review = selected.row

  return (
    <div className={styles.listPage}>
      <PageHeader
        title="Reviews"
        subtitle="What customers said about each job. Low ratings flag a provider automatically."
        actions={
          <Link to="/admin/leaderboard" className="btn btn-outline-primary">
            <i className="bi bi-trophy me-1" aria-hidden="true" /> Leaderboard
          </Link>
        }
      />

      <ListToolbar label="Filter reviews">
        <ListToolbarRow>
          <FilterChips
            label="Filter by stars"
            options={RATING_CHIPS}
            value={values.rating}
            onChange={(rating) => list.update({ rating })}
            counts={list.counts}
          />
          <div className="form-check form-switch mb-0 ms-md-auto">
            <input
              id="flagged-only"
              className="form-check-input"
              type="checkbox"
              role="switch"
              checked={flagged}
              onChange={(event) => list.update({ flagged: event.target.checked ? 'true' : '' })}
            />
            <label htmlFor="flagged-only" className="form-check-label">
              Flagged providers only
            </label>
          </div>
        </ListToolbarRow>
        <ActiveFilters items={activeFilters} onClearAll={list.clearAll} />
      </ListToolbar>

      <DataTable
        caption="Reviews"
        openLabel="Select a row to read the review"
        columns={columns}
        rows={list.rows}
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
              title="Could not load the reviews"
              message={list.list.error}
              action={
                <button type="button" className="btn btn-outline-primary" onClick={list.list.reload}>
                  Try again
                </button>
              }
            />
          ) : list.filtered ? (
            <EmptyState
              icon="bi-star"
              title="No reviews match"
              message="Try another star rating."
              action={
                <button type="button" className="btn btn-outline-primary" onClick={list.clearAll}>
                  Clear all filters
                </button>
              }
            />
          ) : (
            <EmptyState icon="bi-star" title="No reviews yet" message="Customers rate a job after it is completed." />
          )
        }
      />

      <Pagination
        meta={list.meta}
        page={list.page}
        onPage={(page) => list.update({ page })}
        disabled={list.busy}
        noun="reviews"
        pageSize={list.limit}
        onPageSize={list.setLimit}
      />

      <Drawer
        open={selected.open}
        onClose={list.closeDrawer}
        title={review ? `${review.rating} ★ from ${review.customer.name}` : 'Review'}
        subtitle={review && <RelativeTime iso={review.createdAt} />}
        media={review && <ServiceIcon code={review.request.service.code} size={36} />}
        footer={
          review && (
            <Link to={`/admin/requests?id=${review.request.id}`} state={{ hmDrawer: true }} className="btn btn-primary">
              Open the job <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
            </Link>
          )
        }
      >
        {selected.missing ? (
          <EmptyState compact icon="bi-search" title="Not in this list" message="This review is not on this page." />
        ) : !review ? (
          <SkeletonText lines={6} />
        ) : (
          <>
            <div className={styles.quote}>
              <Stars value={review.rating} />
              {review.comment ? (
                <p className="mb-0">“{review.comment}”</p>
              ) : (
                <p className="mb-0 text-muted-hm">No comment.</p>
              )}
            </div>
            <DrawerSection title="People" icon="bi-people">
              <DrawerPerson name={review.customer.name} role="Customer" />
              <DrawerPerson
                name={review.provider.name}
                role="Provider"
                sub={`${Number(review.provider.ratingAvg).toFixed(1)} ★ over ${review.provider.ratingCount} reviews`}
              />
              {review.provider.isFlagged && (
                <div className="alert alert-danger small mb-0">
                  <i className="bi bi-flag-fill me-1" aria-hidden="true" />
                  This provider is flagged: their average fell below 3.0, so they get no offers until checked.
                </div>
              )}
            </DrawerSection>
            <DrawerFacts
              items={[
                { label: 'Job', value: `${review.request.service.name} ${shortId(review.request.id)}` },
                { label: 'Written', value: formatDateTime(review.createdAt) },
              ]}
            />
          </>
        )}
      </Drawer>
    </div>
  )
}

function FlagBadge() {
  return (
    <span className="badge rounded-pill bg-danger-subtle text-danger-emphasis border border-danger-subtle ms-2">
      <i className="bi bi-flag-fill me-1" aria-hidden="true" />
      Flagged
    </span>
  )
}
