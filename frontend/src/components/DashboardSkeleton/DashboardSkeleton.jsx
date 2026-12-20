// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useSidebarCollapsed } from '../../hooks/useSidebarCollapsed'
import { LogoDraw } from '../BrandLogo/LogoDraw'
import { Skeleton } from '../Skeleton/Skeleton'
import styles from './DashboardSkeleton.module.scss'

// Day 13: the Suspense fallbacks of the portals (code splitting).
// While a portal's JavaScript downloads, the user already sees the SHAPE of
// a dashboard (navy sidebar, topbar, cards) instead of a blank page or a
// spinner. When the real page arrives, nothing jumps: it has the same layout.
//
// Screen readers: role="status" + a visually hidden text announce "Loading…";
// the grey blocks themselves are aria-hidden (inside <Skeleton />).

// The content part only: a title, 4 stat cards and 2 big cards
export function PageSkeleton({ label = 'Loading this page…' }) {
  return (
    <div className={styles.page} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <Skeleton width="40%" height={28} />
      <Skeleton width="60%" height={14} />
      <div className={styles.stats}>
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className={styles.card}>
            <Skeleton circle width={40} height={40} />
            <Skeleton width="70%" height={12} />
            <Skeleton width="45%" height={22} />
          </div>
        ))}
      </div>
      <div className={styles.columns}>
        <div className={`${styles.card} ${styles.tall}`}>
          <Skeleton width="35%" height={16} />
          <Skeleton height={12} />
          <Skeleton height={12} />
          <Skeleton width="80%" height={12} />
        </div>
        <div className={`${styles.card} ${styles.tall}`}>
          <Skeleton width="50%" height={16} />
          <Skeleton height={12} />
          <Skeleton width="65%" height={12} />
        </div>
      </div>
    </div>
  )
}

// The whole dashboard frame: shown while a portal chunk (customer, provider,
// partner or admin) downloads, and while the saved login is being checked.
// Logo + sidebar animations: the logo in the skeleton sidebar draws itself
// (LogoDraw), and the skeleton uses the saved collapsed / expanded sidebar
// width, so the real dashboard replaces it without a jump.
export function DashboardSkeleton({ label = 'Loading your dashboard…' }) {
  const [collapsed] = useSidebarCollapsed()

  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ''}`}>
      <div className={styles.sidebar} aria-hidden="true">
        <span className={styles.logoRow}>
          <LogoDraw className={styles.logoDraw} />
          <span className={styles.word} />
        </span>
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <span key={n} className={styles.link} />
        ))}
      </div>
      <div className={styles.main}>
        <div className={styles.topbar} aria-hidden="true">
          <Skeleton width={180} height={20} />
          <Skeleton circle width={36} height={36} />
        </div>
        <main className={styles.content} id="main-content">
          <PageSkeleton label={label} />
        </main>
      </div>
    </div>
  )
}
