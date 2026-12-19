// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { APPROVAL_INFO } from '../../config/providerDocuments'
import { usePartner } from '../../hooks/usePartner'
import { formatDateTime } from '../../utils/format'
import providerStyles from '../provider/Provider.module.scss'
import { typeInfo } from './partnerConfig'

const CHECK_EVERY_MS = 30_000 // the admin's decision sends no live event

// The coloured approval badge: Pending = yellow (#CA8A04), never orange
export function PartnerBadge({ status }) {
  const info = APPROVAL_INFO[status] ?? APPROVAL_INFO.PENDING
  return (
    <span className={`badge rounded-pill text-bg-${info.tone} ${providerStyles.approvalBadge}`}>
      <i className={`bi ${info.icon} me-1`} aria-hidden="true" />
      {info.label}
    </span>
  )
}

// While the business is still loading (skeleton) or could not be loaded
// (error with "Try again"). Used by the gate, the onboarding and the profile.
export function BusinessPlaceholder() {
  const { error, refresh } = usePartner()
  if (error) {
    return (
      <div className="card">
        <EmptyState
          tone="danger"
          icon="bi-wifi-off"
          title="Could not load your business"
          message={error}
          action={
            <button type="button" className="btn btn-outline-primary" onClick={refresh}>
              Try again
            </button>
          }
        />
      </div>
    )
  }
  return (
    <div className="card p-4" aria-busy="true">
      <Skeleton width="40%" height={22} />
      <div className="mt-3">
        <SkeletonText lines={4} />
      </div>
    </div>
  )
}

// Day 11: where the business application stands.
// - PENDING:  what is done, what is missing, "an admin is checking"
// - REJECTED: the admin's reason + "Fix and re-submit" (a new document
//   turns REJECTED back into PENDING: backend reopenIfRejected)
// - APPROVED: the way to the dashboard
// While not approved it asks GET /partners/me again every 30 s, only when
// the tab is visible (a hidden tab would poll for nothing).
export function PartnerStatusCard({ compact = false }) {
  const { business, refresh } = usePartner()
  const status = business?.verificationStatus

  useEffect(() => {
    if (status === 'APPROVED' || compact) return undefined
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, CHECK_EVERY_MS)
    // Coming back to the tab: check at once instead of waiting up to 30 s
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [status, compact, refresh])

  if (!business) return null
  const type = typeInfo(business.type)
  const services = (business.services ?? []).map((service) => service.name).join(', ')

  const steps = [
    { title: 'Business registered', text: `${type.label} · ${business.businessName}, ${business.area}`, done: true },
    {
      title: 'Location and services',
      text: services ? `${services} · pinned on the map` : 'Pick the services you offer.',
      done: Boolean(services) && business.lat !== null,
    },
    {
      title: 'Business document',
      text: business.documentUrl ? 'Uploaded.' : 'Upload your licence or registration certificate.',
      done: Boolean(business.documentUrl),
    },
    {
      title: 'Admin review',
      text:
        status === 'APPROVED'
          ? `Approved${business.verifiedAt ? ` on ${formatDateTime(business.verifiedAt)}` : ''}.`
          : status === 'REJECTED'
            ? 'Rejected. See the reason above.'
            : 'Usually within one working day.',
      done: status === 'APPROVED',
    },
  ]

  return (
    <section
      className={`card ${providerStyles.statusCard} ${compact ? providerStyles.statusCompact : ''}`}
      aria-live="polite"
    >
      <div className={providerStyles.statusHead}>
        <span className={`${providerStyles.statusIcon} ${providerStyles[`status${status}`] ?? ''}`} aria-hidden="true">
          <i className={`bi ${APPROVAL_INFO[status]?.icon ?? 'bi-hourglass-split'}`} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <PartnerBadge status={status} />
          <h2 className={providerStyles.statusTitle}>
            {status === 'APPROVED'
              ? `${business.businessName} is approved`
              : status === 'REJECTED'
                ? 'Your application needs changes'
                : 'Your business is being reviewed'}
          </h2>
          <p className="text-muted-hm mb-0">
            {status === 'APPROVED'
              ? 'Your business shows on the customer map, and your riders and mechanics can take jobs.'
              : status === 'REJECTED'
                ? 'Fix what the admin asked for and upload the document again: your application goes back to the review queue.'
                : 'An admin checks your document and location. Your team, jobs and earnings unlock after approval.'}
          </p>
        </div>
      </div>

      {status === 'REJECTED' && (
        <div className="alert alert-danger d-flex gap-2 mb-0" role="alert">
          <i className="bi bi-chat-square-text-fill" aria-hidden="true" />
          <div>
            <strong>Reason from the admin:</strong> {business.rejectionReason || 'No reason was given.'}
          </div>
        </div>
      )}

      {!compact && (
        <ol className={providerStyles.statusSteps}>
          {steps.map((step) => (
            <li key={step.title} className={step.done ? providerStyles.stepDone : ''}>
              <strong>{step.title}</strong>
              <span>{step.text}</span>
            </li>
          ))}
        </ol>
      )}

      <div className={providerStyles.statusActions}>
        {status === 'REJECTED' && (
          <Link to="/partner/onboarding" className="btn btn-primary">
            <i className="bi bi-arrow-repeat me-1" aria-hidden="true" /> Fix and re-submit
          </Link>
        )}
        {status === 'PENDING' && (
          <Link
            to="/partner/onboarding"
            className={`btn ${business.documentUrl ? 'btn-outline-primary' : 'btn-primary'}`}
          >
            <i className="bi bi-ui-checks me-1" aria-hidden="true" />
            {business.documentUrl ? 'Review my details' : 'Complete onboarding'}
          </Link>
        )}
        {status === 'APPROVED' && (
          <Link to="/partner" className="btn btn-primary">
            Go to my dashboard
          </Link>
        )}
        {status !== 'APPROVED' && (
          <button type="button" className="btn btn-outline-secondary" onClick={refresh}>
            <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" /> Check again
          </button>
        )}
      </div>
    </section>
  )
}
