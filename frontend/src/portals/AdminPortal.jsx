// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Route, Routes } from 'react-router-dom'
import { DashboardLayout } from '../layouts/DashboardLayout'
import NotFound from '../pages/NotFound/NotFound'
import ApprovalsPage from '../pages/admin/ApprovalsPage'
import AdminDashboard from '../pages/admin/DashboardPage'
import PricingPage from '../pages/admin/PricingPage'
import ReceiptsPage from '../pages/admin/ReceiptsPage'
import AdminRequestDetailPage from '../pages/admin/RequestDetailPage'
import AdminRequestsPage from '../pages/admin/RequestsPage'
import AdminReviewsPage from '../pages/admin/ReviewsPage'
import SosPage from '../pages/admin/SosPage'
import UsersPage from '../pages/admin/UsersPage'
import LeaderboardPage from '../pages/customer/LeaderboardPage'
import ProfilePage from '../pages/customer/ProfilePage'

// Day 13: the admin portal as ONE code-split chunk (React.lazy in AppRoutes
// at /admin/*). Customers, providers and partners never download it.
export default function AdminPortal() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="approvals" element={<ApprovalsPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="requests" element={<AdminRequestsPage />} />
        <Route path="requests/:id" element={<AdminRequestDetailPage />} />
        <Route path="receipts" element={<ReceiptsPage />} />
        <Route path="pricing" element={<PricingPage />} />
        <Route path="sos" element={<SosPage />} />
        <Route path="reviews" element={<AdminReviewsPage />} />
        {/* The same public leaderboard page as the customer's */}
        <Route path="leaderboard" element={<LeaderboardPage />} />
        <Route path="account" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
