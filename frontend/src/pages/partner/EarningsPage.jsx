// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors'
import { partnersApi } from '../../api/partnersApi'
import { BarChart } from '../../components/BarChart/BarChart'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Reveal } from '../../components/Reveal/Reveal'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { StatCard } from '../../components/StatCard/StatCard'
import { usePartner } from '../../hooks/usePartner'
import { formatPKR, pktDayLabel } from '../../utils/format'
import shared from '../customer/Customer.module.scss'
import styles from './Partner.module.scss'

const PERIODS = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'Last 30 days' },
]

// Day 11: /partner/earnings, GET /api/partners/me/earnings?period=
// The server splits every paid job (Day 5 commission rules, in paisa so no
// rupee is lost); this page only SHOWS the numbers:
//   fuel sales            -> the pump (no commission on fuel)
//   service amount        -> Hamraah's commission + the riders' share
// with a stacked bar per day and one line per provider.
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export default function EarningsPage() {
  const { business } = usePartner()
  const [params, setParams] = useSearchParams()
  const period = PERIODS.some((option) => option.value === params.get('period')) ? params.get('period') : 'week'
  const [reload, setReload] = useState(0)
  // Saved WITH the key it belongs to: data of another period is never
  // shown under the new label (no setState at the start of the effect)
  const key = `${period}:${reload}`
  const [state, setState] = useState({ key: null, data: null, error: null })

  useEffect(() => {
    const controller = new AbortController()
    partnersApi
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
  const isPump = business.type === 'PETROL_PUMP'
  const periodLabel = PERIODS.find((option) => option.value === period).label
  const totals = data?.totals

  return (
    <div className={shared.page}>
      <PageHeader
        title="Earnings"
        subtitle="What your team earned after Hamraah's commission, and the fuel sold through your riders."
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
            title="Could not load the earnings"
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
          <Reveal className="row g-3" stagger>
            <div className="col-6 col-xl-3">
              <StatCard
                icon="check"
                label="Paid jobs"
                value={totals ? totals.jobs : '—'}
                hint={periodLabel}
                loading={loading}
              />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard
                icon="fuel"
                label="Fuel sales"
                value={totals ? formatPKR(totals.fuelSales) : '—'}
                hint={isPump ? 'Goes to your pump' : 'Workshops sell no fuel'}
                tone="navy"
                loading={loading}
              />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard
                icon="banknote"
                label="Team earnings"
                value={totals ? formatPKR(totals.providersEarnings) : '—'}
                hint="Riders' share after commission"
                tone="success"
                loading={loading}
              />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard
                icon="money-wings"
                label="Hamraah commission"
                value={totals ? formatPKR(totals.commissionAmount) : '—'}
                hint="On the service part only"
                tone="accent"
                loading={loading}
              />
            </div>
          </Reveal>

          <Reveal className="row g-3" stagger>
            <div className="col-lg-7">
              <section className={`card ${shared.section}`} aria-labelledby="earn-daily">
                <div className={shared.sectionHeader}>
                  <h3 id="earn-daily">
                    <i className="bi bi-bar-chart-fill me-2 text-primary" aria-hidden="true" />
                    Day by day
                  </h3>
                </div>
                <div className={shared.sectionBody}>
                  {loading ? (
                    <Skeleton height={220} />
                  ) : period === 'today' ? (
                    <p className="small text-muted-hm mb-0">
                      <i className="bi bi-info-circle me-1" aria-hidden="true" />
                      Choose “Last 7 days” or “Last 30 days” to see one bar per day.
                    </p>
                  ) : (
                    <BarChart
                      data={data.daily}
                      series={[
                        ...(isPump ? [{ key: 'fuelSales', label: 'Fuel sales', tone: 'navy' }] : []),
                        { key: 'providersEarnings', label: 'Team earnings', tone: 'primary' },
                        { key: 'commissionAmount', label: 'Hamraah commission', tone: 'accent' },
                      ]}
                      labelOf={(day) => pktDayLabel(day.date)}
                      titleOf={(day) => pktDayLabel(day.date, { weekday: 'long', day: 'numeric', month: 'long' })}
                      detailOf={(day) => `(${day.jobs} ${day.jobs === 1 ? 'job' : 'jobs'})`}
                      formatValue={formatPKR}
                      emptyText="No paid jobs on any day of this period yet."
                    />
                  )}
                </div>
              </section>
            </div>
            <div className="col-lg-5">
              <section className={`card ${shared.section}`} aria-labelledby="earn-split">
                <div className={shared.sectionHeader}>
                  <h3 id="earn-split">
                    <i className="bi bi-pie-chart-fill me-2 text-primary" aria-hidden="true" />
                    Where the money goes
                  </h3>
                </div>
                <div className={shared.sectionBody}>
                  {loading ? <SkeletonText lines={6} /> : <CommissionSplit totals={totals} isPump={isPump} />}
                </div>
              </section>
            </div>
          </Reveal>

          <section className={`card ${shared.section}`} aria-labelledby="earn-providers">
            <div className={shared.sectionHeader}>
              <h3 id="earn-providers">
                <i className="bi bi-people-fill me-2 text-primary" aria-hidden="true" />
                By provider
              </h3>
            </div>
            {loading ? (
              <div className={shared.sectionBody}>
                <SkeletonText lines={4} />
              </div>
            ) : data.providers.length === 0 ? (
              <EmptyState
                compact
                icon="bi-cash-coin"
                title="Nothing earned in this period"
                message="Paid jobs of your riders and mechanics show up here, one line per person."
              />
            ) : (
              // Day 13 (keyboard): on a phone this table scrolls sideways but has
              // no link or button inside, so tabIndex={0} lets a keyboard user
              // focus the box and scroll it with the arrow keys; role +
              // aria-label tell a screen reader what the box is
              <div className="table-responsive" tabIndex={0} role="region" aria-label="Earnings per rider or mechanic">
                <table className="table table-hover align-middle mb-0">
                  <thead>
                    <tr>
                      <th scope="col">Provider</th>
                      <th scope="col" className="text-end">
                        Jobs
                      </th>
                      {isPump && (
                        <th scope="col" className="text-end">
                          Fuel sold
                        </th>
                      )}
                      <th scope="col" className="text-end">
                        Service
                      </th>
                      <th scope="col" className="text-end">
                        Earned
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.providers.map((row) => (
                      <tr key={row.providerId}>
                        <th scope="row" className="fw-semibold">
                          {row.name}
                        </th>
                        <td className="text-end">{row.jobs}</td>
                        {isPump && <td className="text-end">{formatPKR(row.fuelSold)}</td>}
                        <td className="text-end">{formatPKR(row.serviceAmount)}</td>
                        <td className="text-end fw-bold text-success">{formatPKR(row.netEarnings)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

// Everything customers paid in the period, in one bar of three parts:
// fuel (the pump keeps all of it) + riders' share + Hamraah's commission
function CommissionSplit({ totals, isPump }) {
  const fuel = Number(totals.fuelSales) || 0
  const service = Number(totals.serviceAmount) || 0
  const riders = Number(totals.providersEarnings) || 0
  const fee = Number(totals.commissionAmount) || 0
  const all = fuel + service
  if (all === 0) return <p className="small text-muted-hm mb-0">No paid jobs in this period.</p>

  const percent = (part) => Math.round((part / all) * 100)
  const feePercent = service > 0 ? Math.round((fee / service) * 100) : 0
  return (
    <>
      {/* UI round "3D charts": one glossy 3D tube (.hm-tube), its parts in a
          .hm-tube-group so they fill up together */}
      <div
        className={`hm-tube ${styles.split}`}
        role="img"
        aria-label={`Fuel ${percent(fuel)}%, team ${percent(riders)}%, Hamraah ${percent(fee)}% of all money paid`}
      >
        <span className="hm-tube-group">
          {fuel > 0 && <span className={`hm-tube-fill ${styles.fuel}`} style={{ width: `${(fuel / all) * 100}%` }} />}
          <span className={`hm-tube-fill ${styles.riders}`} style={{ width: `${(riders / all) * 100}%` }} />
          <span className={`hm-tube-fill ${styles.fee}`} style={{ width: `${(fee / all) * 100}%` }} />
        </span>
      </div>
      <dl className={styles.splitRows}>
        {isPump && (
          <div>
            <dt>
              <span className={`${styles.legendDot} ${styles.fuel}`} aria-hidden="true" />
              Fuel sales (to your pump)
            </dt>
            <dd>{formatPKR(fuel)}</dd>
          </div>
        )}
        <div>
          <dt>Service paid by customers</dt>
          <dd>{formatPKR(service)}</dd>
        </div>
        <div className={styles.splitSub}>
          <dt>
            <span className={`${styles.legendDot} ${styles.fee}`} aria-hidden="true" />
            Hamraah commission ({feePercent}%)
          </dt>
          <dd>− {formatPKR(fee)}</dd>
        </div>
        <div className={styles.splitTotal}>
          <dt>
            <span className={`${styles.legendDot} ${styles.riders}`} aria-hidden="true" />
            Your team keeps
          </dt>
          <dd>{formatPKR(riders)}</dd>
        </div>
      </dl>
      <p className="small text-muted-hm mb-0 mt-2">
        <i className="bi bi-info-circle me-1" aria-hidden="true" />
        {isPump
          ? 'Hamraah takes no commission on fuel: fuel money belongs to the pump.'
          : 'The commission is taken from the service amount of each paid job.'}
      </p>
    </>
  )
}
