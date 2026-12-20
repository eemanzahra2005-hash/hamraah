// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors'
import { providerApi } from '../../api/providerApi'
import { BarChart } from '../../components/BarChart/BarChart'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { Icon3D } from '../../components/Icon3D/Icon3D'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Reveal } from '../../components/Reveal/Reveal'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { StatCard } from '../../components/StatCard/StatCard'
import { serviceStyle } from '../../config/services'
import { formatDateTime, formatPKR, humanize, pktDayLabel, shortId } from '../../utils/format'
import shared from '../customer/Customer.module.scss'
import styles from './Provider.module.scss'

const PERIODS = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'Last 30 days' },
]

// /provider/earnings: GET /api/providers/me/earnings?period=today|week|month
// The server splits every paid job (Day 5 commission rules, in paisa so
// no rupee is lost to rounding); this page only SHOWS the numbers:
// totals, the commission split, a daily bar chart (pure CSS, no chart
// library), the split per service and the latest jobs.
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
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

          <Reveal className="row g-3" stagger>
            <div className="col-6 col-xl-3">
              <StatCard
                icon="banknote"
                label="You earned"
                value={data ? formatPKR(data.totals.netEarnings) : '—'}
                hint={PERIODS.find((option) => option.value === period).label}
                tone="success"
                loading={loading}
              />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard
                icon="check"
                label="Paid jobs"
                value={data ? data.totals.jobs : '—'}
                hint="Counted once the customer paid"
                loading={loading}
              />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard
                icon="money-wings"
                label="Commission"
                value={data ? formatPKR(data.totals.commissionAmount) : '—'}
                hint="Hamraah's share"
                tone="accent"
                loading={loading}
              />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard
                icon="fuel"
                label="Fuel collected"
                value={data ? formatPKR(data.totals.fuelCollected) : '—'}
                hint="Belongs to the pump"
                tone="warning"
                loading={loading}
              />
            </div>
          </Reveal>

          <Reveal className="row g-3" stagger>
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
          </Reveal>

          <Reveal className="row g-3" stagger>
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
                          <Icon3D name={serviceStyle(row.service).icon3d} size={36} float={false} />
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
          </Reveal>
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
      {/* UI round "3D charts": a glossy 3D tube, both parts fill up together */}
      <div
        className={`hm-tube ${styles.split}`}
        role="img"
        aria-label={`You keep ${mine}%, Hamraah keeps ${100 - mine}%`}
      >
        <span className="hm-tube-group">
          <span className={`hm-tube-fill ${styles.splitMine}`} style={{ width: `${mine}%` }} />
          <span className={`hm-tube-fill ${styles.splitFee}`} style={{ width: `${100 - mine}%` }} />
        </span>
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

// Day 11: the pure CSS bar chart now lives in components/BarChart (the
// partner and admin portals use the same one). One bar per day.
function DailyChart({ days }) {
  return (
    <BarChart
      data={days}
      series={[{ key: 'netEarnings', label: 'You earned', tone: 'primary' }]}
      labelOf={(day) => pktDayLabel(day.date)}
      titleOf={(day) => pktDayLabel(day.date, { weekday: 'long', day: 'numeric', month: 'long' })}
      detailOf={(day) => `(${day.jobs} ${day.jobs === 1 ? 'job' : 'jobs'})`}
      formatValue={formatPKR}
      emptyText="No paid jobs on any day of this period yet."
    />
  )
}
