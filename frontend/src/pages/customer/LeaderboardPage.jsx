// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors'
import { leaderboardApi } from '../../api/safetyApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Stars } from '../../components/RatingInput/RatingInput'
import { Reveal } from '../../components/Reveal/Reveal'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { serviceStyle } from '../../config/services'
import { formatDateTime, timeAgo } from '../../utils/format'
import styles from './Customer.module.scss'

const PERIODS = [
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
]
const SERVICES = [
  { value: '', label: 'All services' },
  { value: 'FUEL', label: 'Fuel' },
  { value: 'TYRE', label: 'Tyre' },
  { value: 'BATTERY', label: 'Battery' },
  { value: 'MECHANIC', label: 'Mechanic' },
  { value: 'TOWING', label: 'Towing' },
]
// The 3 weekly badges (backend/src/leaderboard/leaderboard-score.ts BADGES)
const BADGE_ICON = {
  'Fastest Rescuer': 'bi-lightning-charge-fill',
  '5★ Hero': 'bi-star-fill',
  'Most Jobs this Week': 'bi-trophy-fill',
}
const MEDAL = { 1: 'text-warning', 2: 'text-secondary', 3: 'text-info' }
const percent = (value) => `${Math.round(value * 100)}%`

// /customer/leaderboard: GET /api/leaderboard?period=week|month&service=
// The score (out of 100) and the badges are computed by the backend; the
// page only shows them. The filters live in the URL, so a link can be shared.
// UI animations: the cards lift on hover / tap, a gradient border runs
// around them and their icon bounces (hm-card-hover, _motion.scss).
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export default function LeaderboardPage() {
  const [params, setParams] = useSearchParams()
  const period = params.get('period') === 'month' ? 'month' : 'week'
  const service = SERVICES.some((option) => option.value === params.get('service')) ? params.get('service') : ''
  const [board, setBoard] = useState({ status: 'loading', data: null, error: null })
  const [reload, setReload] = useState(0)
  const [open, setOpen] = useState(null) // providerId whose reviews are shown

  useEffect(() => {
    const controller = new AbortController()
    leaderboardApi
      .list(service ? { period, service } : { period }, controller.signal)
      .then((data) => setBoard({ status: 'done', data, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setBoard({ status: 'error', data: null, error: getErrorMessage(error) })
      })
    return () => controller.abort()
  }, [period, service, reload])

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const data = board.data
  const loading = board.status === 'loading' || !data

  return (
    <div className={styles.page}>
      <PageHeader
        title="Top providers"
        subtitle="Ranked by completed jobs (40%), rating (40%) and arriving on time (20%)."
      />

      <div className={styles.toolbar}>
        <div className={styles.pills} role="group" aria-label="Period">
          {PERIODS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`${styles.pill} ${period === option.value ? styles.pillActive : ''}`}
              aria-pressed={period === option.value}
              onClick={() => setFilter('period', option.value === 'week' ? '' : option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div>
          <label htmlFor="leaderboard-service" className="visually-hidden">
            Service
          </label>
          <select
            id="leaderboard-service"
            className="form-select form-select-sm"
            value={service}
            onChange={(event) => setFilter('service', event.target.value)}
          >
            {SERVICES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 3D charts round: while loading, 3 placeholders as tall as the badge
          cards keep their place, so the leaderboard below does not jump down
          when the badges arrive (Lighthouse layout shift 0.66 -> ~0) */}
      {loading && board.status !== 'error' && (
        <div className="row g-3" aria-hidden="true">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="col-md-4">
              <Skeleton height={68} radius="var(--bs-card-border-radius)" />
            </div>
          ))}
        </div>
      )}
      {data?.badges.length > 0 && (
        <Reveal className="row g-3" stagger>
          {data.badges.map((award) => (
            <div key={award.badge} className="col-md-4">
              <div className={`card h-100 hm-card-hover ${styles.itemCard}`} title={award.rule}>
                <div className="d-flex align-items-center gap-2">
                  <span className="icon-tile">
                    <i className={`bi ${BADGE_ICON[award.badge] ?? 'bi-award-fill'}`} aria-hidden="true" />
                  </span>
                  <div className={styles.rowMain}>
                    <div className="small text-muted-hm">{award.badge}</div>
                    <strong>{award.name}</strong>
                    <div className="small text-muted-hm">{award.value}</div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </Reveal>
      )}

      <section className={`card ${styles.section}`}>
        <div className={styles.sectionHeader}>
          <h3>Leaderboard</h3>
          {data && (
            <span className="small text-muted-hm">
              {formatDateTime(data.from)} – {formatDateTime(data.to)}
            </span>
          )}
        </div>
        <div className={styles.sectionBody} aria-busy={loading}>
          {board.status === 'error' ? (
            <EmptyState
              compact
              tone="danger"
              icon="bi-wifi-off"
              title="Could not load the leaderboard"
              message={board.error}
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setReload((v) => v + 1)}>
                  Try again
                </button>
              }
            />
          ) : loading ? (
            Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={56} className="mb-2" />)
          ) : data.data.length === 0 ? (
            <EmptyState
              compact
              icon="bi-trophy"
              title="No completed jobs in this period"
              message="Try a longer period or all services."
            />
          ) : (
            <ol className="list-unstyled mb-0">
              {data.data.map((row, index) => (
                <li key={row.providerId} className={styles.leaderRow}>
                  <div className={styles.requestRow}>
                    {/* Day 13: aria-label is not allowed on a plain <span>; a
                        screen reader reads the hidden "Rank 1" text instead */}
                    <span className={`${styles.rank} ${MEDAL[row.rank] ?? ''}`}>
                      {row.rank <= 3 ? (
                        <i className="bi bi-trophy-fill" aria-hidden="true" />
                      ) : (
                        <span aria-hidden="true">{row.rank}</span>
                      )}
                      <span className="visually-hidden">Rank {row.rank}</span>
                    </span>
                    <div className={styles.rowMain}>
                      <div className={styles.rowTitle}>
                        {row.name}
                        {row.badges.map((badge) => (
                          <span key={badge} className="badge rounded-pill text-bg-primary ms-2" title={badge}>
                            <i className={`bi ${BADGE_ICON[badge] ?? 'bi-award-fill'} me-1`} aria-hidden="true" />
                            {badge}
                          </span>
                        ))}
                      </div>
                      <div className={styles.rowSub}>
                        <Stars value={row.ratingAvg} count={row.ratingCount} /> · {row.completedJobs} jobs
                        {row.avgArrivalMinutes !== null && ` · arrives in ${row.avgArrivalMinutes} min on average`}
                      </div>
                    </div>
                    <div className={styles.rowEnd}>
                      <strong className="fs-5">{row.score}</strong>
                      <div className={styles.rowSub}>score</div>
                    </div>
                  </div>
                  <div className={`hm-tube ${styles.scoreBar}`} aria-hidden="true">
                    <span className="hm-tube-fill" style={{ width: `${Math.min(100, row.score)}%`, '--i': index }} />
                  </div>
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 small text-muted-hm">
                    <span>
                      Jobs {percent(row.parts.jobs)} · Rating {percent(row.parts.rating)} · On time{' '}
                      {percent(row.parts.punctuality)}
                    </span>
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0"
                      aria-expanded={open === row.providerId}
                      onClick={() => setOpen(open === row.providerId ? null : row.providerId)}
                    >
                      {open === row.providerId ? 'Hide reviews' : 'Read reviews'}
                    </button>
                  </div>
                  {open === row.providerId && <ProviderReviews providerId={row.providerId} />}
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  )
}

// GET /api/providers/:id/reviews (public: customers' first names only)
function ProviderReviews({ providerId }) {
  const [state, setState] = useState({ status: 'loading', data: [] })

  useEffect(() => {
    const controller = new AbortController()
    leaderboardApi
      .reviews(providerId, { page: 1, limit: 5 }, controller.signal)
      .then((result) => setState({ status: 'done', data: result.data }))
      .catch(() => !controller.signal.aborted && setState({ status: 'error', data: [] }))
    return () => controller.abort()
  }, [providerId])

  if (state.status === 'loading') return <Skeleton height={48} className="mt-2" />
  if (state.status === 'error') return <p className="small text-danger mt-2 mb-0">Could not load the reviews.</p>
  if (state.data.length === 0) return <p className="small text-muted-hm mt-2 mb-0">No reviews yet.</p>

  return (
    <ul className={styles.reviewList}>
      {state.data.map((review) => (
        <li key={review.id}>
          <div className="d-flex justify-content-between gap-2">
            <span>
              <Stars value={review.rating} /> <strong className="ms-1">{review.customerName}</strong>
              {review.service && (
                <i
                  className={`bi ${serviceStyle(review.service).icon} ms-2 text-muted-hm`}
                  role="img"
                  aria-label={review.service}
                  title={review.service}
                />
              )}
            </span>
            <span className="small text-muted-hm">{timeAgo(review.createdAt)}</span>
          </div>
          {review.comment && (
            <p className="mb-0 small" dir="auto">
              {review.comment}
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}
