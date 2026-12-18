// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors'
import { providerApi } from '../../api/providerApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { StatCard } from '../../components/StatCard/StatCard'
import { serviceStyle } from '../../config/services'
import { formatDateTime, formatPKR, humanize, shortId } from '../../utils/format'
import shared from '../customer/Customer.module.scss'
import styles from './Provider.module.scss'

const PERIODS = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'Last 30 days' },
]

// "2026-12-14" (a Pakistan date from the server) -> "Mon 14"
const dayLabel = (date, options = { weekday: 'short', day: 'numeric' }) =>
  new Date(`${date}T12:00:00+05:00`).toLocaleDateString('en-PK', { ...options, timeZone: 'Asia/Karachi' })

// /provider/earnings: GET /api/providers/me/earnings?period=today|week|month
// The server splits every paid job (Day 5 commission rules, in paisa so
// no rupee is lost to rounding); this page only SHOWS the numbers:
// totals, the commission split, a daily bar chart (pure CSS, no chart
// library), the split per service and the latest jobs.
export default function EarningsPage() {
  const [params, setParams] = useSearchParams()
  const period = PERIODS.some((option) => option.value === params.get('period')) ? params.get('period') : 'week'
  const [reload, setReload] = useState(0)
  // Saved WITH the key it belongs to: data of another period is never
  // shown under the new label (no setState at the start of the effect)
  const key = `${period}:${reload}`
  const [state, setState] = useState({ key: null, data: null, error: null })

  useEffect(() => {
    const controller = new AbortController()
    providerApi
      .earnings(period, controller.signal)
      .then((data) => setState({ key, data, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ key, data: null, error: getErrorMessage(error) })
      })
    return () => controller.abort()
  }, [key, period])

  const current = state.key === key ? state : null
  const data = current?.data ?? null
  const loading = !current

  return (
    <div className={shared.page}>
      <PageHeader
        title="Earnings"
        subtitle="What you earned after Hamraah's commission. Fuel money belongs to the pump and is shown apart."
        actions={
          <div className="btn-group" role="group" aria-label="Period">
            {PERIODS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`btn btn-sm ${period === option.value ? 'btn-primary' : 'btn-outline-primary'}`}
                aria-pressed={period === option.value}
                onClick={() => setParams(option.value === 'week' ? {} : { period: option.value }, { replace: true })}
              >
                {option.label}
              </button>
            ))}
          </div>
        }
      />

      {current?.error ? (
        <div className="card">
          <EmptyState
            tone="danger"
            icon="bi-wifi-off"
            title="Could not load your earnings"
            message={current.error}
            action={
              <button type="button" className="btn btn-primary" onClick={() => setReload((value) => value + 1)}>
                Try again
              </button>
            }
          />
        </div>
      ) : (
        <>
          <Balance data={data} loading={loading} />

          <div className="row g-3">
            <div className="col-6 col-xl-3">
              <StatCard
                icon="bi-wallet2"
                label="You earned"
                value={data ? formatPKR(data.totals.netEarnings) : '—'}
                hint={PERIODS.find((option) => option.value === period).label}
                tone="success"
                loading={loading}
              />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard
                icon="bi-check2-circle"
                label="Paid jobs"
                value={data ? data.totals.jobs : '—'}
                hint="Counted once the customer paid"
                loading={loading}
              />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard
                icon="bi-percent"
                label="Commission"
                value={data ? formatPKR(data.totals.commissionAmount) : '—'}
                hint="Hamraah's share"
                tone="accent"
                loading={loading}
              />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard
                icon="bi-fuel-pump"
                label="Fuel collected"
                value={data ? formatPKR(data.totals.fuelCollected) : '—'}
                hint="Belongs to the pump"
                tone="warning"
                loading={loading}
              />
            </div>
          </div>

          <div className="row g-3">
            <div className="col-lg-7">
              <section className={`card ${shared.section}`} aria-label="Daily earnings">
                <div className={shared.sectionHeader}>
                  <h3>
                    <i className="bi bi-bar-chart-fill me-2 text-primary" aria-hidden="true" />
                    Day by day
                  </h3>
                </div>
                <div className={shared.sectionBody}>
                  {loading ? (
                    <Skeleton height={200} />
                  ) : period === 'today' ? (
                    <p className="small text-muted-hm mb-0">
                      Choose “Last 7 days” or “Last 30 days” to see one bar per day.
                    </p>
                  ) : (
                    <DailyChart days={data.daily} />
                  )}
                </div>
              </section>
            </div>
            <div className="col-lg-5">
              <section className={`card ${shared.section}`} aria-label="Commission breakdown">
                <div className={shared.sectionHeader}>
                  <h3>
                    <i className="bi bi-pie-chart-fill me-2 text-primary" aria-hidden="true" />
                    Where the money goes
                  </h3>
                </div>
                <div className={shared.sectionBody}>
                  {loading ? <SkeletonText lines={5} /> : <CommissionSplit data={data} />}
                </div>
              </section>
            </div>
          </div>

          <div className="row g-3">
            <div className="col-lg-5">
              <section className={`card ${shared.section}`} aria-label="By service">
                <div className={shared.sectionHeader}>
                  <h3>By service</h3>
                </div>
                <div className={shared.sectionBody}>
                  {loading ? (
                    <SkeletonText lines={3} />
                  ) : data.byService.length === 0 ? (
                    <p className="small text-muted-hm mb-0">No paid jobs in this period.</p>
                  ) : (
                    <ul className={styles.serviceList}>
                      {data.byService.map((row) => (
                        <li key={row.service}>
                          <span className="icon-tile">
                            <i className={`bi ${serviceStyle(row.service).icon}`} aria-hidden="true" />
                          </span>
                          <span className="flex-grow-1">
                            <strong>{humanize(row.service)}</strong>
                            <span className="d-block small text-muted-hm">
                              {row.jobs} {row.jobs === 1 ? 'job' : 'jobs'}
                            </span>
                          </span>
                          <strong>{formatPKR(row.netEarnings)}</strong>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>
            <div className="col-lg-7">
              <section className={`card ${shared.section}`} aria-label="Latest paid jobs">
                <div className={shared.sectionHeader}>
                  <h3>Latest paid jobs</h3>
                  <Link to="/provider/jobs?status=COMPLETED" className="small fw-semibold">
                    All jobs
                  </Link>
                </div>
                {loading ? (
                  <div className={shared.sectionBody}>
                    <SkeletonText lines={4} />
                  </div>
                ) : data.jobs.length === 0 ? (
                  <EmptyState
                    compact
                    icon="bi-cash-coin"
                    title="Nothing earned in this period"
                    message="Go online and accept jobs; each paid job shows up here."
                  />
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0">
                      <thead>
                        <tr>
                          <th scope="col">Job</th>
                          <th scope="col" className="text-end">
                            Service
                          </th>
                          <th scope="col" className="text-end">
                            Commission
                          </th>
                          <th scope="col" className="text-end">
                            You earned
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.jobs.map((job) => (
                          <tr key={job.requestId}>
                            <td>
                              <Link to={`/provider/jobs/${job.requestId}`} className="fw-semibold">
                                {humanize(job.service)} {shortId(job.requestId)}
                              </Link>
                              <span className="d-block small text-muted-hm">{formatDateTime(job.earnedAt)}</span>
                            </td>
                            <td className="text-end">{formatPKR(job.serviceAmount)}</td>
                            <td className="text-end text-muted-hm">
                              {formatPKR(job.commissionAmount)}
                              <span className="d-block small">{job.commissionPercent}%</span>
                            </td>
                            <td className="text-end fw-bold text-success">{formatPKR(job.netEarnings)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

// The "wallet" of a rider: everything earned so far. Hamraah has no
// payouts yet (no payout table in the backend), so this is said plainly.
function Balance({ data, loading }) {
  return (
    <section className={styles.balance} aria-label="Balance">
      <div>
        <span className={styles.balanceLabel}>Earned since you joined</span>
        {loading ? (
          <Skeleton width={180} height={40} />
        ) : (
          <strong className={styles.balanceValue}>{formatPKR(data.allTime.netEarnings)}</strong>
        )}
        <span className={styles.balanceSub}>
          {data ? `${data.allTime.jobs} paid ${data.allTime.jobs === 1 ? 'job' : 'jobs'}` : ' '}
        </span>
      </div>
      <p className={styles.balanceNote}>
        <i className="bi bi-info-circle me-1" aria-hidden="true" />
        Payouts are not part of Hamraah yet, so there is no payout history. Cash you collect stays with you.
      </p>
    </section>
  )
}

// What customers paid for your work = Hamraah's commission + your share.
// One stacked bar (two widths in %) + the numbers under it.
function CommissionSplit({ data }) {
  const { serviceAmount, commissionAmount, netEarnings, fuelCollected } = data.totals
  const total = Number(serviceAmount) || 0
  if (total === 0) return <p className="small text-muted-hm mb-0">No paid jobs in this period.</p>
  const mine = Math.round((Number(netEarnings) / total) * 100)
  return (
    <>
      <div className={styles.split} role="img" aria-label={`You keep ${mine}%, Hamraah keeps ${100 - mine}%`}>
        <span className={styles.splitMine} style={{ width: `${mine}%` }} />
        <span className={styles.splitFee} style={{ width: `${100 - mine}%` }} />
      </div>
      <dl className={styles.splitRows}>
        <div>
          <dt>Customers paid for your work</dt>
          <dd>{formatPKR(serviceAmount)}</dd>
        </div>
        <div>
          <dt>
            <span className={`${styles.dot} ${styles.dotFee}`} aria-hidden="true" /> Hamraah commission
          </dt>
          <dd>− {formatPKR(commissionAmount)}</dd>
        </div>
        <div className={styles.splitTotal}>
          <dt>
            <span className={`${styles.dot} ${styles.dotMine}`} aria-hidden="true" /> You keep ({mine}%)
          </dt>
          <dd>{formatPKR(netEarnings)}</dd>
        </div>
      </dl>
      {Number(fuelCollected) > 0 && (
        <p className="small text-muted-hm mb-0">
          <i className="bi bi-fuel-pump me-1" aria-hidden="true" />
          Plus {formatPKR(fuelCollected)} of fuel money, which goes to the pump (no commission on fuel).
        </p>
      )}
    </>
  )
}

// Pure CSS bar chart: each bar's height is its share of the best day.
// An <ol> (not a canvas), so a screen reader reads every day and amount.
function DailyChart({ days }) {
  const best = Math.max(0, ...days.map((day) => Number(day.netEarnings)))
  const total = days.reduce((sum, day) => sum + Number(day.netEarnings), 0)
  if (total === 0) {
    return <p className="small text-muted-hm mb-0">No paid jobs on any day of this period yet.</p>
  }
  const many = days.length > 10 // a month: label every 5th day only
  return (
    <ol className={styles.chart} style={{ '--bars': days.length }}>
      {days.map((day, index) => {
        const amount = Number(day.netEarnings)
        const height = best > 0 ? Math.max(amount > 0 ? 4 : 0, Math.round((amount / best) * 100)) : 0
        const label = dayLabel(day.date)
        const full = dayLabel(day.date, { weekday: 'long', day: 'numeric', month: 'long' })
        return (
          <li key={day.date} className={styles.chartCol} title={`${full}: ${formatPKR(amount)} (${day.jobs} jobs)`}>
            <span className="visually-hidden">
              {full}: {formatPKR(amount)} from {day.jobs} {day.jobs === 1 ? 'job' : 'jobs'}
            </span>
            <span className={styles.chartTrack} aria-hidden="true">
              <span className={styles.chartBar} style={{ height: `${height}%` }} />
            </span>
            <span className={styles.chartLabel} aria-hidden="true">
              {!many || index % 5 === 0 || index === days.length - 1 ? label : ''}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
