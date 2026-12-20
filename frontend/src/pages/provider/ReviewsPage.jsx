// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../../api/errors'
import { providerApi } from '../../api/providerApi'
import { leaderboardApi } from '../../api/safetyApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Stars } from '../../components/RatingInput/RatingInput'
import { Reveal } from '../../components/Reveal/Reveal'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { useProvider } from '../../hooks/useProvider'
import { humanize, initials, timeAgo } from '../../utils/format'
import shared from '../customer/Customer.module.scss'
import styles from './Provider.module.scss'

const PAGE_SIZE = 8
const TOP = 5 // rows of the weekly leaderboard shown here
// The 3 weekly badges (backend/src/leaderboard/leaderboard-score.ts)
const BADGE_ICON = {
  'Fastest Rescuer': 'bi-lightning-charge-fill',
  '5★ Hero': 'bi-star-fill',
  'Most Jobs this Week': 'bi-trophy-fill',
}
const percent = (value) => `${Math.round(value * 100)}%`

// Small custom hook: load once per "key" (null = not yet), cancel the call
// when the key changes or the page closes. The newest load function is
// kept in a ref, so a new arrow on every render does not reload.
function useLoad(load, key) {
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })
  const [state, setState] = useState({ key: null, data: null, error: null })
  useEffect(() => {
    if (key === null) return undefined
    const controller = new AbortController()
    loadRef
      .current(controller.signal)
      .then((data) => setState({ key, data, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ key, data: null, error: getErrorMessage(error) })
      })
    return () => controller.abort()
  }, [key])
  return state.key === key ? state : { key, data: null, error: null }
}

// /provider/reviews: what customers said + where I stand this week.
//   GET /api/providers/:id/reviews?page=  (public: first names only)
//   GET /api/providers/me/badges          (my rank, score and badges)
//   GET /api/leaderboard?period=week      (the top 5, me highlighted)
// UI animations: the cards lift on hover / tap, a gradient border runs
// around them and their icon bounces (hm-card-hover, _motion.scss).
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export default function ReviewsPage() {
  const { profile } = useProvider()
  const myId = profile?.id ?? null
  const [page, setPage] = useState(1)

  const reviews = useLoad(
    (signal) => providerApi.reviews(myId, { page, limit: PAGE_SIZE }, signal),
    myId ? `${myId}:${page}` : null,
  )
  const badges = useLoad((signal) => providerApi.badges(signal), 'badges')
  const board = useLoad((signal) => leaderboardApi.list({ period: 'week' }, signal), 'board')

  const rating = reviews.data?.provider ?? { ratingAvg: profile?.ratingAvg, ratingCount: profile?.ratingCount }
  const meta = reviews.data?.meta
  const week = badges.data?.thisWeek ?? null

  return (
    <div className={shared.page}>
      <PageHeader
        title="Reviews & rank"
        subtitle="What customers say about you, and your place on this week's board."
      />

      <Reveal className="row g-3" stagger>
        {/* ---------- Average rating ---------- */}
        <div className="col-md-5 col-xl-4">
          <section className={`card h-100 hm-card-hover ${styles.ratingCard}`} aria-label="Average rating">
            <span className={styles.ratingBig}>
              {Number(rating.ratingCount) > 0 ? Number(rating.ratingAvg).toFixed(1) : '—'}
            </span>
            <Stars value={Number(rating.ratingAvg) || 0} count={Number(rating.ratingCount) || 0} />
            <p className="small text-muted-hm mb-0 mt-2">
              {Number(rating.ratingCount) > 0
                ? `Average of ${rating.ratingCount} ${Number(rating.ratingCount) === 1 ? 'review' : 'reviews'}`
                : 'No reviews yet. Customers can rate you after they pay.'}
            </p>
          </section>
        </div>

        {/* ---------- My week ---------- */}
        <div className="col-md-7 col-xl-8">
          <section className={`card h-100 ${shared.section}`} aria-label="My rank this week">
            <div className={shared.sectionHeader}>
              <h3>
                <i className="bi bi-trophy-fill me-2 text-primary" aria-hidden="true" />
                This week
              </h3>
            </div>
            <div className={shared.sectionBody}>
              {badges.error ? (
                <p className="small text-danger mb-0">{badges.error}</p>
              ) : !badges.data ? (
                <SkeletonText lines={3} />
              ) : week ? (
                <>
                  <div className={styles.rankLine}>
                    <span className={styles.rankBig}>#{week.rank}</span>
                    <span>
                      of {week.outOf} providers · score <strong>{week.score}</strong>/100 · {week.completedJobs}{' '}
                      {week.completedJobs === 1 ? 'job' : 'jobs'}
                    </span>
                  </div>
                  <div className={`hm-tube ${shared.scoreBar}`} aria-hidden="true">
                    <span className="hm-tube-fill" style={{ width: `${Math.min(100, week.score)}%` }} />
                  </div>
                  <p className="small text-muted-hm mt-2 mb-3">
                    Jobs {percent(week.parts.jobs)} · Rating {percent(week.parts.rating)} · On time{' '}
                    {percent(week.parts.punctuality)} (40% jobs, 40% rating, 20% arriving on time)
                  </p>
                </>
              ) : (
                <p className="small text-muted-hm">
                  Complete a job this week to appear on the leaderboard (the last 7 days count).
                </p>
              )}

              {badges.data && (
                <div className="d-flex flex-wrap gap-2">
                  {badges.data.allBadges.length === 0 && (
                    <span className="small text-muted-hm">No badges were won this week yet.</span>
                  )}
                  {badges.data.allBadges.map((award) => {
                    const mine = badges.data.badges.some((item) => item.badge === award.badge)
                    return (
                      <span
                        key={award.badge}
                        className={`badge rounded-pill ${mine ? 'text-bg-primary' : 'text-bg-light border'}`}
                        title={award.rule}
                      >
                        <i className={`bi ${BADGE_ICON[award.badge] ?? 'bi-award-fill'} me-1`} aria-hidden="true" />
                        {award.badge}: {mine ? 'yours!' : award.holder}
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </Reveal>

      <Reveal className="row g-3" stagger>
        {/* ---------- Reviews ---------- */}
        <div className="col-lg-7">
          <section
            className={`card ${shared.section}`}
            aria-label="Reviews"
            aria-busy={!reviews.data && !reviews.error}
          >
            <div className={shared.sectionHeader}>
              <h3>
                <i className="bi bi-chat-quote-fill me-2 text-primary" aria-hidden="true" />
                Reviews
              </h3>
              {meta && <span className="small text-muted-hm">{meta.total} in total</span>}
            </div>
            {reviews.error ? (
              <EmptyState
                compact
                tone="danger"
                icon="bi-wifi-off"
                title="Could not load reviews"
                message={reviews.error}
              />
            ) : !reviews.data ? (
              <div className={shared.sectionBody}>
                {Array.from({ length: 3 }, (_, index) => (
                  <Skeleton key={index} height={64} className="mb-2" />
                ))}
              </div>
            ) : reviews.data.data.length === 0 ? (
              <EmptyState
                compact
                icon="bi-star"
                title="No reviews yet"
                message="After a paid job, the customer can rate you from 1 to 5 stars."
              />
            ) : (
              <ul className={styles.reviewList}>
                {reviews.data.data.map((review) => (
                  <li key={review.id}>
                    <div className="d-flex align-items-center gap-2">
                      <span className={styles.reviewAvatar} aria-hidden="true">
                        {initials(review.customerName)}
                      </span>
                      <strong className="flex-grow-1">{review.customerName}</strong>
                      <Stars value={review.rating} />
                    </div>
                    <p className="mb-0" dir="auto">
                      {review.comment || <span className="text-muted-hm">No comment.</span>}
                    </p>
                    <span className="small text-muted-hm">
                      {review.service ? `${humanize(review.service)} · ` : ''}
                      {timeAgo(review.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {meta?.totalPages > 1 && (
              <nav className="d-flex justify-content-between align-items-center p-3 border-top" aria-label="Pages">
                <span className="small text-muted-hm">
                  Page {meta.page} of {meta.totalPages}
                </span>
                <div className="btn-group">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    <i className="bi bi-chevron-left" aria-hidden="true" /> Newer
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={page >= meta.totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    Older <i className="bi bi-chevron-right" aria-hidden="true" />
                  </button>
                </div>
              </nav>
            )}
          </section>
        </div>

        {/* ---------- Weekly leaderboard (top 5) ---------- */}
        <div className="col-lg-5">
          <section className={`card ${shared.section}`} aria-label="Leaderboard">
            <div className={shared.sectionHeader}>
              <h3>
                <i className="bi bi-bar-chart-steps me-2 text-primary" aria-hidden="true" />
                Top {TOP} this week
              </h3>
            </div>
            {board.error ? (
              <EmptyState compact tone="danger" icon="bi-wifi-off" title="Could not load" message={board.error} />
            ) : !board.data ? (
              <div className={shared.sectionBody}>
                <SkeletonText lines={5} />
              </div>
            ) : board.data.data.length === 0 ? (
              <EmptyState compact icon="bi-trophy" title="No completed jobs this week" message="Be the first!" />
            ) : (
              <ol className={styles.board}>
                {board.data.data.slice(0, TOP).map((row) => (
                  <li key={row.providerId} className={row.providerId === myId ? styles.boardMe : ''}>
                    <span className={styles.boardRank}>{row.rank}</span>
                    <span className="flex-grow-1 min-w-0">
                      <strong className="d-block text-truncate">
                        {row.name}
                        {row.providerId === myId && <span className="badge text-bg-primary ms-2">You</span>}
                      </strong>
                      <span className="small text-muted-hm">
                        {row.completedJobs} jobs · {Number(row.ratingAvg).toFixed(1)}★
                      </span>
                    </span>
                    <strong>{row.score}</strong>
                  </li>
                ))}
              </ol>
            )}
            {week && week.rank > TOP && (
              <p className="small text-muted-hm px-3 pb-3 mb-0">
                You are #{week.rank}. Finish more jobs on time with good ratings to climb.
              </p>
            )}
          </section>
        </div>
      </Reveal>
    </div>
  )
}
