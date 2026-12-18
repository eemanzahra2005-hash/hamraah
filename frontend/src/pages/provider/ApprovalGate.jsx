// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Navigate, Outlet } from 'react-router-dom'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { DOCUMENT_SLOTS, missingDocuments } from '../../config/providerDocuments'
import { useProvider } from '../../hooks/useProvider'
import { ApprovalStatus } from './ApprovalStatus'

// Day 10: a LAYOUT ROUTE that guards the work pages (dashboard, jobs,
// earnings, reviews). Like RoleRoute checks the role, this checks the
// APPROVAL: until an admin approves the profile, the provider sees the
// status screen instead of the page (the backend would answer 403 anyway:
// ApprovedGuard). A brand-new provider with no documents goes straight to
// the onboarding wizard.
export default function ApprovalGate() {
  const { profile, profileError, profileLoading, approved, refreshProfile } = useProvider()

  if (profileLoading) {
    return (
      <div className="card p-4" aria-busy="true">
        <Skeleton width="40%" height={22} />
        <div className="mt-3">
          <SkeletonText lines={4} />
        </div>
      </div>
    )
  }
  if (profileError) {
    return (
      <div className="card">
        <EmptyState
          tone="danger"
          icon="bi-wifi-off"
          title="Could not load your provider profile"
          message={profileError}
          action={
            <button type="button" className="btn btn-outline-primary" onClick={refreshProfile}>
              Try again
            </button>
          }
        />
      </div>
    )
  }
  if (approved) return <Outlet />

  // Nothing uploaded yet (just registered): start the wizard
  const nothingUploaded = missingDocuments(profile).length === DOCUMENT_SLOTS.length && !profile.documentUrl
  if (profile.verificationStatus === 'PENDING' && nothingUploaded) {
    return <Navigate to="/provider/onboarding" replace />
  }
  return <ApprovalStatus />
}
