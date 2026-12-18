// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/adminApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Pagination } from '../../components/Pagination/Pagination'
import { Stars } from '../../components/RatingInput/RatingInput'
import { SkeletonText } from '../../components/Skeleton/Skeleton'
import { serviceStyle } from '../../config/services'
import { formatDateTime, shortId } from '../../utils/format'
import shared from '../customer/Customer.module.scss'
import { useKeyedFetch, useUrlFilters } from './adminHooks'

const PAGE_SIZE = 15
const RATINGS = [
  { value: '', label: 'All stars' },
  { value: '1', label: '1 ★' },
  { value: '2', label: '2 ★' },
  { value: '3', label: '3 ★' },
  { value: '4', label: '4 ★' },
  { value: '5', label: '5 ★' },
]

// Day 11: /admin/reviews. Every customer review, newest first.
// GET /api/admin/reviews?rating=&flagged=&page=&limit= (Day 11).
// "Flagged providers only": Day 5 flags a provider whose average falls
// below 3.0 after 5 reviews (they stop getting offers until checked), so
// the admin reads exactly the reviews behind a flag.
export default function ReviewsPage() {
  const { get, update, page } = useUrlFilters()
  const rating = RATINGS.some((item) => item.value === get('rating')) ? get('rating') : ''
  const flagged = get('flagged') === 'true'

  const list = useKeyedFetch(`${rating}|${flagged}|${page}`, (signal) =>
    adminApi.reviews({ ...(rating && { rating }), ...(flagged && { flagged: true }), page, limit: PAGE_SIZE }, signal),
  )
  const shown = list.data ?? list.previous
  const reviews = shown?.data ?? []
  const filtered = Boolean(rating || flagged)

  return (
    <div className={shared.page}>
      <PageHeader
        title="Reviews"
        subtitle="What customers said about each job. Low ratings flag a provider automatically."
        actions={
          <Link to="/admin/leaderboard" className="btn btn-outline-primary">
            <i className="bi bi-trophy me-1" aria-hidden="true" /> Leaderboard
          </Link>
        }
      />

      <div className="d-flex flex-wrap align-items-center gap-3">
        <div className={`${shared.pills} mb-0`} role="group" aria-label="Filter by stars">
          {RATINGS.map((item) => (
            <button
              key={item.value || 'all'}
              type="button"
              className={`${shared.pill} ${rating === item.value ? shared.pillActive : ''}`}
              aria-pressed={rating === item.value}
              onClick={() => update({ rating: item.value })}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="form-check form-switch mb-0">
          <input
            id="flagged-only"
            className="form-check-input"
            type="checkbox"
            role="switch"
            checked={flagged}
            onChange={(event) => update({ flagged: event.target.checked ? 'true' : '' })}
          />
          <label htmlFor="flagged-only" className="form-check-label">
            Flagged providers only
          </label>
        </div>
      </div>

      <div className="card" aria-busy={list.loading}>
        {list.error ? (
          <EmptyState
            tone="danger"
            icon="bi-exclamation-triangle"
            title="Could not load the reviews"
            message={list.error}
            action={
              <button type="button" className="btn btn-outline-primary" onClick={list.reload}>
                Try again
              </button>
            }
          />
        ) : !shown ? (
          <div className="card-body">
            <SkeletonText lines={8} />
          </div>
        ) : reviews.length === 0 ? (
          <EmptyState
            icon="bi-star"
            title={filtered ? 'No reviews match' : 'No reviews yet'}
            message={filtered ? 'Try another star rating.' : 'Customers rate a job after it is completed.'}
            action={
              filtered && (
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={() => update({ rating: '', flagged: '' })}
                >
                  Clear filters
                </button>
              )
            }
          />
        ) : (
          <ul className="list-group list-group-flush" style={{ opacity: list.loading ? 0.6 : 1 }}>
            {reviews.map((review) => {
              const look = serviceStyle(review.request.service.code)
              return (
                <li key={review.id} className="list-group-item p-3">
                  <div className="d-flex flex-wrap justify-content-between gap-2">
                    <div className="min-w-0">
                      <Stars value={review.rating} />
                      <div className="fw-semibold mt-1">
                        {review.customer.name} <span className="fw-normal text-muted-hm">rated</span>{' '}
                        {review.provider.name}
                        {review.provider.isFlagged && (
                          <span className="badge rounded-pill bg-danger-subtle text-danger-emphasis border border-danger-subtle ms-2">
                            <i className="bi bi-flag-fill me-1" aria-hidden="true" />
                            Flagged
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-end small text-muted-hm">
                      <time dateTime={review.createdAt}>{formatDateTime(review.createdAt)}</time>
                      <div>
                        <i className={`bi ${look.icon} me-1`} style={{ color: look.color }} aria-hidden="true" />
                        <Link to={`/admin/requests/${review.request.id}`}>
                          {review.request.service.name} {shortId(review.request.id)}
                        </Link>
                      </div>
                    </div>
                  </div>
                  {review.comment ? (
                    <p className="mb-0 mt-2">“{review.comment}”</p>
                  ) : (
                    <p className="mb-0 mt-2 small text-muted-hm">No comment.</p>
                  )}
                  <div className="small text-muted-hm mt-1">
                    {review.provider.name}: {Number(review.provider.ratingAvg).toFixed(1)} ★ average over{' '}
                    {review.provider.ratingCount} reviews
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <Pagination
        meta={shown?.meta}
        page={page}
        onPage={(next) => update({ page: next })}
        disabled={list.loading}
        noun="reviews"
      />
    </div>
  )
}
