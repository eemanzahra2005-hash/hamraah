// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Route, Routes } from 'react-router-dom'
import { DashboardLayout } from '../layouts/DashboardLayout'
import NotFound from '../pages/NotFound/NotFound'
import ProfilePage from '../pages/customer/ProfilePage'
import ApprovalGate from '../pages/provider/ApprovalGate'
import ProviderDashboard from '../pages/provider/DashboardPage'
import EarningsPage from '../pages/provider/EarningsPage'
import ProviderJobsPage from '../pages/provider/JobsPage'
import OnboardingWizard from '../pages/provider/OnboardingWizard'
import ProviderProfilePage from '../pages/provider/ProfilePage'
import ProviderShell from '../pages/provider/ProviderShell'
import ReviewsPage from '../pages/provider/ReviewsPage'
import ActiveJobPage from '../pages/provider/job/ActiveJobPage'

// Day 13: the provider portal as ONE code-split chunk (React.lazy in
// AppRoutes at /provider/*). Same routes as Day 10:
// ProviderShell holds the shared state (online switch, GPS, job offers);
// ApprovalGate keeps unapproved providers out of the work pages (the
// backend's ApprovedGuard would answer 403 anyway).
export default function ProviderPortal() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route element={<ProviderShell />}>
          {/* Open while PENDING / REJECTED too */}
          <Route path="onboarding" element={<OnboardingWizard />} />
          <Route path="profile" element={<ProviderProfilePage />} />
          <Route path="account" element={<ProfilePage />} />
          {/* Approved providers only */}
          <Route element={<ApprovalGate />}>
            <Route index element={<ProviderDashboard />} />
            <Route path="jobs" element={<ProviderJobsPage />} />
            <Route path="jobs/:id" element={<ActiveJobPage />} />
            <Route path="earnings" element={<EarningsPage />} />
            <Route path="reviews" element={<ReviewsPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
