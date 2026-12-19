// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Route, Routes } from 'react-router-dom'
import { DashboardLayout } from '../layouts/DashboardLayout'
import NotFound from '../pages/NotFound/NotFound'
import ProfilePage from '../pages/customer/ProfilePage'
import PartnerDashboard from '../pages/partner/DashboardPage'
import PartnerEarningsPage from '../pages/partner/EarningsPage'
import PartnerJobDetailPage from '../pages/partner/JobDetailPage'
import PartnerJobsPage from '../pages/partner/JobsPage'
import PartnerOnboarding from '../pages/partner/OnboardingPage'
import PartnerApprovalGate from '../pages/partner/PartnerApprovalGate'
import PartnerShell from '../pages/partner/PartnerShell'
import PartnerProfilePage from '../pages/partner/ProfilePage'
import PartnerProvidersPage from '../pages/partner/ProvidersPage'

// Day 13: the partner portal (petrol pump / workshop owner) as ONE
// code-split chunk (React.lazy in AppRoutes at /partner/*). Same routes as
// Day 11: PartnerShell holds the business (context), PartnerApprovalGate
// keeps unapproved businesses out of the work pages.
export default function PartnerPortal() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route element={<PartnerShell />}>
          {/* Open while PENDING / REJECTED too */}
          <Route path="onboarding" element={<PartnerOnboarding />} />
          <Route path="profile" element={<PartnerProfilePage />} />
          <Route path="account" element={<ProfilePage />} />
          {/* Approved businesses only */}
          <Route element={<PartnerApprovalGate />}>
            <Route index element={<PartnerDashboard />} />
            <Route path="providers" element={<PartnerProvidersPage />} />
            <Route path="jobs" element={<PartnerJobsPage />} />
            <Route path="jobs/:id" element={<PartnerJobDetailPage />} />
            <Route path="earnings" element={<PartnerEarningsPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
