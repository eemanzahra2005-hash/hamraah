// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Navigate, Outlet } from 'react-router-dom'
import { usePartner } from '../../hooks/usePartner'
import { BusinessPlaceholder, PartnerStatusCard } from './PartnerStatus'

// Day 11: a LAYOUT ROUTE that guards the pages of an approved business
// (dashboard, providers, jobs, earnings). Like RoleRoute checks the role,
// this checks the APPROVAL; the backend would answer 403 anyway
// (ApprovedGuard). A new business with no document goes to the onboarding.
export default function PartnerApprovalGate() {
  const { business, loading, error, approved } = usePartner()

  if (loading || error) return <BusinessPlaceholder />
  if (approved) return <Outlet />

  // Just registered, nothing uploaded yet: start the onboarding wizard
  if (business.verificationStatus === 'PENDING' && !business.documentUrl) {
    return <Navigate to="/partner/onboarding" replace />
  }
  return <PartnerStatusCard />
}
