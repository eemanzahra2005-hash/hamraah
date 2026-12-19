// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { APPROVAL_INFO, DOCUMENT_SLOTS, missingDocuments } from '../../config/providerDocuments'
import { useProvider } from '../../hooks/useProvider'
import { formatDateTime } from '../../utils/format'
import styles from './Provider.module.scss'

const CHECK_EVERY_MS = 30_000 // the admin's decision sends no live event

// The coloured status badge (Pending = yellow #CA8A04, never orange)
export function ApprovalBadge({ status }) {
  const info = APPROVAL_INFO[status] ?? APPROVAL_INFO.PENDING
  return (
    <span className={`badge rounded-pill text-bg-${info.tone} ${styles.approvalBadge}`}>
      <i className={`bi ${info.icon} me-1`} aria-hidden="true" />
      {info.label}
    </span>
  )
}

// Day 10: where the provider's application stands.
// - PENDING:  what is done, what is missing, and "an admin is checking"
// - REJECTED: the admin's reason and a button to fix it and apply again
//   (uploading a new document turns REJECTED back into PENDING: backend
//   reopenIfRejected)
// - APPROVED: ready to go online
// While pending it asks GET /providers/me again every 30 s, so the screen
// changes by itself when the admin approves (polling, because the admin's
// decision sends no socket event).
export function ApprovalStatus({ compact = false }) {
  const { profile, refreshProfile } = useProvider()
  const status = profile?.verificationStatus

  useEffect(() => {
    if (status === 'APPROVED' || compact) return undefined
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refreshProfile()
    }, CHECK_EVERY_MS)
    return () => clearInterval(timer)
  }, [status, compact, refreshProfile])

  if (!profile) return null
  const missing = missingDocuments(profile)
  const uploaded = DOCUMENT_SLOTS.length - missing.length
  const vehicleDone = Boolean(profile.vehicleNumber)

  const steps = [
    { title: 'Account created', text: `CNIC ${profile.cnicNumber}`, done: true },
    {
      title: 'Services and vehicle',
      text: vehicleDone
        ? `${profile.services.map((service) => service.name).join(', ')} · ${profile.vehicleNumber}`
        : 'Add your vehicle number in the onboarding.',
      done: vehicleDone,
    },
    {
      title: 'Documents',
      text:
        missing.length === 0
          ? 'CNIC front and back, licence and photo uploaded.'
          : `${uploaded} of ${DOCUMENT_SLOTS.length} uploaded. Missing: ${missing.map((slot) => slot.label).join(', ')}.`,
      done: missing.length === 0,
    },
    {
      title: 'Admin review',
      text:
        status === 'APPROVED'
          ? `Approved${profile.verifiedAt ? ` on ${formatDateTime(profile.verifiedAt)}` : ''}.`
          : status === 'REJECTED'
            ? 'Rejected. See the reason above.'
            : 'Usually within one working day.',
      done: status === 'APPROVED',
    },
  ]

  return (
    <section className={`card ${styles.statusCard} ${compact ? styles.statusCompact : ''}`} aria-live="polite">
      <div className={styles.statusHead}>
        <span className={`${styles.statusIcon} ${styles[`status${status}`] ?? ''}`} aria-hidden="true">
          <i className={`bi ${APPROVAL_INFO[status]?.icon ?? 'bi-hourglass-split'}`} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <ApprovalBadge status={status} />
          <h2 className={styles.statusTitle}>
            {status === 'APPROVED'
              ? 'You are approved'
              : status === 'REJECTED'
                ? 'Your application needs changes'
                : 'Your application is being reviewed'}
          </h2>
          <p className="text-muted-hm mb-0">
            {status === 'APPROVED'
              ? 'Go online from the dashboard to receive job offers within 15 km.'
              : status === 'REJECTED'
                ? 'Fix what the admin asked for and upload the document again: your application goes back to the review queue.'
                : 'An admin checks your CNIC, licence and photo. Jobs, earnings and reviews unlock after approval.'}
          </p>
        </div>
      </div>

      {status === 'REJECTED' && (
        <div className="alert alert-danger d-flex gap-2 mb-0" role="alert">
          <i className="bi bi-chat-square-text-fill" aria-hidden="true" />
          <div>
            <strong>Reason from the admin:</strong> {profile.rejectionReason || 'No reason was given.'}
          </div>
        </div>
      )}

      {!compact && (
        <ol className={styles.statusSteps}>
          {steps.map((step) => (
            <li key={step.title} className={step.done ? styles.stepDone : ''}>
              <strong>{step.title}</strong>
              <span>{step.text}</span>
            </li>
          ))}
        </ol>
      )}

      <div className={styles.statusActions}>
        {status === 'REJECTED' && (
          <Link to="/provider/onboarding" className="btn btn-primary">
            <i className="bi bi-arrow-repeat me-1" aria-hidden="true" /> Fix and re-submit
          </Link>
        )}
        {status === 'PENDING' && (
          <Link
            to="/provider/onboarding"
            className={`btn ${missing.length > 0 ? 'btn-primary' : 'btn-outline-primary'}`}
          >
            <i className="bi bi-ui-checks me-1" aria-hidden="true" />
            {missing.length > 0 ? 'Complete onboarding' : 'Review my details'}
          </Link>
        )}
        {status === 'APPROVED' && compact === false && (
          <Link to="/provider" className="btn btn-primary">
            Go to my dashboard
          </Link>
        )}
        {status !== 'APPROVED' && (
          <button type="button" className="btn btn-outline-secondary" onClick={refreshProfile}>
            <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" /> Check again
          </button>
        )}
      </div>
    </section>
  )
}
