// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { StatCard } from '../../components/StatCard/StatCard'
import styles from './Dashboard.module.scss'

const STEPS = [
  { title: 'Register your business', text: 'Done — it is waiting for admin review.', done: true },
  { title: 'Upload your business document', text: 'Licence or registration, checked by an admin.' },
  { title: 'Get approved', text: 'Your pump or workshop then appears on the customer map.' },
  { title: 'Riders and mechanics join you', text: 'They pick your business when they register.' },
]

// Partner (petrol pump / workshop owner) home. Placeholders until the
// partner screens are built; those routes need an approved business.
export default function PartnerDashboard() {
  return (
    <div className={styles.page}>
      <section className={styles.banner} aria-label="Business">
        <div className={styles.bannerText}>
          <h2>Grow your business with Hamraah</h2>
          <p>
            Your riders deliver fuel and your mechanics fix cars across the twin cities. Track every job and rupee here.
          </p>
        </div>
        <div className={styles.bannerActions}>
          <span className={styles.pendingPill}>
            <i className="bi bi-hourglass-split" aria-hidden="true" /> New businesses are reviewed by an admin
          </span>
        </div>
      </section>

      <div className="row g-3">
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="bi-people-fill" label="My riders" value="—" hint="Providers working for you" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="bi-fuel-pump-fill"
            label="Fuel sold"
            tone="accent"
            value="—"
            hint="Litres delivered this month"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="bi-clock-history" label="Jobs" tone="navy" value="—" hint="Handled by your team" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="bi-cash-stack" label="Earnings" tone="success" value="—" hint="Your riders' net earnings" />
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-7">
          <div className={`card ${styles.panel}`}>
            <div className={styles.panelHeader}>
              <h2>Live jobs of your team</h2>
            </div>
            <EmptyState
              icon="bi-geo-alt"
              title="No active jobs"
              message="Jobs your riders and mechanics accept will show here with their live status."
            />
          </div>
        </div>
        <div className="col-lg-5">
          <div className={`card ${styles.panel}`}>
            <div className={styles.panelHeader}>
              <h2>Getting started</h2>
            </div>
            <div className={styles.panelBody}>
              <ol className={styles.checklist}>
                {STEPS.map((step) => (
                  <li key={step.title} className={step.done ? styles.done : ''}>
                    <strong>{step.title}</strong>
                    <span>{step.text}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
