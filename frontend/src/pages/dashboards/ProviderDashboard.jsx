// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { StatCard } from '../../components/StatCard/StatCard'
import styles from './Dashboard.module.scss'

// How a new provider starts working (the backend's approval flow)
const STEPS = [
  { title: 'Create your account', text: 'Done — your profile is waiting for review.', done: true },
  { title: 'Upload your CNIC or licence', text: 'An admin checks your documents.' },
  { title: 'Get approved', text: 'You will get a notification when your profile is approved.' },
  { title: 'Go online and accept jobs', text: 'Each offer waits 45 seconds for your answer.' },
]

// Provider home. Placeholder numbers for now: the earnings, rating and
// offers routes need an approved profile and get their screens next.
export default function ProviderDashboard() {
  return (
    <div className={styles.page}>
      <section className={styles.banner} aria-label="Status">
        <div className={styles.bannerText}>
          <h2>Ready to help drivers nearby?</h2>
          <p>Go online to receive job offers within 15 km. Accept quickly — the next provider is asked after 45 s.</p>
        </div>
        <div className={styles.bannerActions}>
          <span className={styles.pendingPill}>
            <i className="bi bi-broadcast" aria-hidden="true" /> Online switch coming next
          </span>
        </div>
      </section>

      <div className="row g-3">
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="bi-cash-stack"
            label="Earnings (week)"
            tone="success"
            value="—"
            hint="After the platform commission"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="bi-check2-circle" label="Jobs done" value="—" hint="Completed this week" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="bi-star-fill" label="Rating" tone="warning" value="—" hint="Average of customer reviews" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="bi-trophy-fill" label="Rank" tone="accent" value="—" hint="Weekly leaderboard" />
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-7">
          <div className={`card ${styles.panel}`}>
            <div className={styles.panelHeader}>
              <h2>Job offers</h2>
            </div>
            <EmptyState
              icon="bi-broadcast"
              title="No job offers right now"
              message="When a customer near you needs help, the offer appears here with the price and distance."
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
