// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useState } from 'react'
import { adminApi } from '../../api/adminApi'
import { getErrorMessage } from '../../api/errors'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { StatCard } from '../../components/StatCard/StatCard'
import { ROLE_INFO } from '../../config/roles'
import { formatNumber, formatPKR, plural } from '../../utils/format'
import styles from './Dashboard.module.scss'

// Admin home: LIVE numbers from GET /api/admin/stats (one request).
// Local state is enough: only this page uses the stats.
export default function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [status, setStatus] = useState('loading') // 'loading' | 'success' | 'error'
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0) // +1 = load again

  useEffect(() => {
    // "ignore" protects against a race: if the page is left (or Refresh is
    // clicked again) before the answer arrives, the old answer is dropped.
    let ignore = false
    adminApi
      .stats()
      .then((data) => {
        if (ignore) return
        setStats(data)
        setStatus('success')
      })
      .catch((err) => {
        if (ignore) return
        setError(getErrorMessage(err))
        setStatus('error')
      })
    return () => {
      ignore = true
    }
  }, [reloadKey])

  // Refresh / Try again: an event handler, so setting state here is fine
  const load = useCallback(() => {
    setStatus('loading')
    setReloadKey((key) => key + 1)
  }, [])

  const loading = status === 'loading'

  if (status === 'error') {
    return (
      <div className="card">
        <EmptyState
          tone="danger"
          icon="bi-cloud-slash"
          title="Statistics could not be loaded"
          message={error}
          action={
            <button type="button" className="btn btn-primary" onClick={load}>
              <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" /> Try again
            </button>
          }
        />
      </div>
    )
  }

  const byRole = stats?.usersByRole ?? {}
  const maxRole = Math.max(1, ...Object.values(byRole))
  const receipts = stats?.fuelReceipts ?? {}

  return (
    <div className={styles.page}>
      <section className={styles.banner} aria-label="Platform status">
        <div className={styles.bannerText}>
          <h2>Platform overview</h2>
          <p>Approve new partners and providers, watch live requests and respond to SOS alerts — all from here.</p>
        </div>
        <div className={styles.bannerActions}>
          <button type="button" className="btn btn-glass" onClick={load} disabled={loading}>
            {loading ? (
              <span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />
            ) : (
              <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" />
            )}
            Refresh
          </button>
        </div>
      </section>

      <div className="row g-3">
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="bi-people-fill"
            label="Users"
            value={formatNumber(stats?.totalUsers)}
            hint={`${plural(byRole.CUSTOMER, 'customer', 'customers')} · ${plural(byRole.PROVIDER, 'provider', 'providers')}`}
            loading={loading}
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="bi-patch-check-fill"
            label="Pending approvals"
            tone="warning"
            value={formatNumber(stats?.pendingApprovals?.total)}
            hint={`${plural(stats?.pendingApprovals?.partners, 'business', 'businesses')} · ${plural(stats?.pendingApprovals?.providers, 'provider', 'providers')}`}
            loading={loading}
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="bi-broadcast"
            label="Providers online"
            tone="accent"
            value={formatNumber(stats?.providersOnline)}
            hint={`${formatNumber(stats?.flaggedProviders)} flagged for low ratings`}
            loading={loading}
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="bi-graph-up-arrow"
            label="Revenue (30 days)"
            tone="success"
            value={formatPKR(stats?.revenue?.last30Days?.platformRevenue)}
            hint={`${stats?.revenue?.commissionPercent ?? '—'}% commission · ${plural(stats?.revenue?.last30Days?.paidJobs, 'paid job', 'paid jobs')}`}
            loading={loading}
          />
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-6">
          <div className={`card ${styles.panel}`}>
            <div className={styles.panelHeader}>
              <h2>Users by role</h2>
            </div>
            <div className={styles.panelBody}>
              <div className={styles.bars} aria-busy={loading}>
                {Object.keys(ROLE_INFO).map((role) => (
                  <div key={role}>
                    <div className={styles.barRow}>
                      <span>
                        <i className={`bi ${ROLE_INFO[role].icon} me-2 text-primary`} aria-hidden="true" />
                        {ROLE_INFO[role].label}
                      </span>
                      <span>{loading ? '' : formatNumber(byRole[role])}</span>
                    </div>
                    {loading ? (
                      <Skeleton height={8} radius={999} />
                    ) : (
                      <div
                        className={styles.bar}
                        role="img"
                        aria-label={`${byRole[role] ?? 0} ${ROLE_INFO[role].label} accounts`}
                      >
                        <span style={{ width: `${((byRole[role] ?? 0) / maxRole) * 100}%` }} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className={`card ${styles.panel}`}>
            <div className={styles.panelHeader}>
              <h2>Fuel receipt checks (OCR)</h2>
            </div>
            <div className={styles.panelBody}>
              <div className={styles.receipts}>
                {[
                  ['MATCH', 'Match'],
                  ['MISMATCH', 'Mismatch'],
                  ['UNREADABLE', 'Unreadable'],
                ].map(([key, label]) => (
                  <div key={key}>
                    {loading ? (
                      <Skeleton width="50%" height={26} className="mx-auto mb-1" />
                    ) : (
                      <strong>{formatNumber(receipts[key])}</strong>
                    )}
                    <span>{label}</span>
                  </div>
                ))}
              </div>
              <EmptyState
                compact
                icon="bi-sign-stop"
                title="SOS console coming next"
                message="Open SOS alerts will appear here live, with the customer's location and tracking link."
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
