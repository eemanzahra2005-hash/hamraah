// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Skeleton } from '../Skeleton/Skeleton'
import styles from './StatCard.module.scss'

// One number on a dashboard: icon, label, value and a short hint.
// tone: primary | accent | success | warning | danger | navy
// loading: shows skeletons in place of the value (same size, no jump)
// UI animations: hm-card-hover = lift, running gradient border, glow, and the
// icon (hm-card-icon) bounces. Used for the KPIs of all 4 portals.
export function StatCard({ icon, label, value, hint, tone = 'primary', loading = false }) {
  return (
    <div className={`card h-100 hm-card-hover ${styles.card} ${styles[tone]}`} aria-busy={loading}>
      <div className={styles.body}>
        <div className={styles.top}>
          <span className={styles.label}>{label}</span>
          <span className={`hm-card-icon ${styles.icon}`}>
            <i className={`bi ${icon}`} aria-hidden="true" />
          </span>
        </div>
        {loading ? (
          <>
            <Skeleton width="55%" height={30} className="mb-2" />
            <Skeleton width="80%" height={12} />
          </>
        ) : (
          <>
            <div className={styles.value}>{value}</div>
            {hint && <div className={styles.hint}>{hint}</div>}
          </>
        )}
      </div>
    </div>
  )
}
