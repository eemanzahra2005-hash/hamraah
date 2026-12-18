// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { PageLoader } from '../components/PageLoader/PageLoader'
import { ROLES } from '../config/roles'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { PublicLayout } from '../layouts/PublicLayout'
import Landing from '../pages/Landing/Landing'
import { GuestRoute } from './GuestRoute'
import { ProtectedRoute } from './ProtectedRoute'
import { RoleRoute } from './RoleRoute'

// Code splitting: React.lazy() downloads a page's JavaScript only when the
// page is first opened. A visitor who only reads the landing page never
// downloads the admin dashboard or the Leaflet map of the register form.
const Login = lazy(() => import('../pages/Auth/Login'))
const Register = lazy(() => import('../pages/Auth/Register'))
const CustomerDashboard = lazy(() => import('../pages/dashboards/CustomerDashboard'))
// Day 8: the customer portal
const BookingWizard = lazy(() => import('../pages/customer/booking/BookingWizard'))
const RequestsPage = lazy(() => import('../pages/customer/RequestsPage'))
const RequestDetailPage = lazy(() => import('../pages/customer/RequestDetailPage'))
const VehiclesPage = lazy(() => import('../pages/customer/VehiclesPage'))
const ContactsPage = lazy(() => import('../pages/customer/ContactsPage'))
const WalletPage = lazy(() => import('../pages/customer/WalletPage'))
const ProfilePage = lazy(() => import('../pages/customer/ProfilePage'))
const LeaderboardPage = lazy(() => import('../pages/customer/LeaderboardPage'))
// Day 12: the dashboard warning-light detector
const WarningLightsPage = lazy(() => import('../pages/customer/warning-lights/WarningLightsPage'))
const TrackPage = lazy(() => import('../pages/Track/TrackPage'))
// Day 10: the provider portal. ProviderShell holds the shared state (online
// switch, GPS, job offers); ApprovalGate keeps unapproved providers out of
// the work pages (the backend's ApprovedGuard would answer 403 anyway).
const ProviderShell = lazy(() => import('../pages/provider/ProviderShell'))
const ApprovalGate = lazy(() => import('../pages/provider/ApprovalGate'))
const ProviderDashboard = lazy(() => import('../pages/provider/DashboardPage'))
const ProviderJobsPage = lazy(() => import('../pages/provider/JobsPage'))
const ActiveJobPage = lazy(() => import('../pages/provider/job/ActiveJobPage'))
const EarningsPage = lazy(() => import('../pages/provider/EarningsPage'))
const ReviewsPage = lazy(() => import('../pages/provider/ReviewsPage'))
const ProviderProfilePage = lazy(() => import('../pages/provider/ProfilePage'))
const OnboardingWizard = lazy(() => import('../pages/provider/OnboardingWizard'))
// Day 11: the partner portal. Same idea as the provider's: PartnerShell holds
// the business (context), PartnerApprovalGate keeps unapproved businesses out
// of the work pages (the backend's ApprovedGuard would answer 403 anyway).
const PartnerShell = lazy(() => import('../pages/partner/PartnerShell'))
const PartnerApprovalGate = lazy(() => import('../pages/partner/PartnerApprovalGate'))
const PartnerOnboarding = lazy(() => import('../pages/partner/OnboardingPage'))
const PartnerDashboard = lazy(() => import('../pages/partner/DashboardPage'))
const PartnerProvidersPage = lazy(() => import('../pages/partner/ProvidersPage'))
const PartnerJobsPage = lazy(() => import('../pages/partner/JobsPage'))
const PartnerJobDetailPage = lazy(() => import('../pages/partner/JobDetailPage'))
const PartnerEarningsPage = lazy(() => import('../pages/partner/EarningsPage'))
const PartnerProfilePage = lazy(() => import('../pages/partner/ProfilePage'))
// Day 11: the admin portal
const AdminDashboard = lazy(() => import('../pages/admin/DashboardPage'))
const AdminApprovalsPage = lazy(() => import('../pages/admin/ApprovalsPage'))
const AdminUsersPage = lazy(() => import('../pages/admin/UsersPage'))
const AdminRequestsPage = lazy(() => import('../pages/admin/RequestsPage'))
const AdminRequestDetailPage = lazy(() => import('../pages/admin/RequestDetailPage'))
const AdminReceiptsPage = lazy(() => import('../pages/admin/ReceiptsPage'))
const AdminPricingPage = lazy(() => import('../pages/admin/PricingPage'))
const AdminSosPage = lazy(() => import('../pages/admin/SosPage'))
const AdminReviewsPage = lazy(() => import('../pages/admin/ReviewsPage'))
const NotFound = lazy(() => import('../pages/NotFound/NotFound'))

// All the URLs of the app, as nested routes.
// A route without a path (element only) is a "layout route": it wraps its
// children, e.g. ProtectedRoute checks the login once for all 4 dashboards.
export function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* ---------- Public ---------- */}
        <Route element={<PublicLayout />}>
          <Route index element={<Landing />} />
          {/* Day 8: the share-trip link (family members have no account) */}
          <Route path="/track/:shareToken" element={<TrackPage />} />
        </Route>

        {/* ---------- Visitors only (logged-in users go to their dashboard) ---------- */}
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        {/* ---------- Logged in + the right role ---------- */}
        <Route element={<ProtectedRoute />}>
          <Route element={<RoleRoute allow={[ROLES.CUSTOMER]} />}>
            <Route path="/customer" element={<DashboardLayout />}>
              <Route index element={<CustomerDashboard />} />
              <Route path="book" element={<BookingWizard />} />
              <Route path="requests" element={<RequestsPage />} />
              <Route path="requests/:id" element={<RequestDetailPage />} />
              <Route path="vehicles" element={<VehiclesPage />} />
              <Route path="contacts" element={<ContactsPage />} />
              <Route path="wallet" element={<WalletPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="leaderboard" element={<LeaderboardPage />} />
              <Route path="warning-lights" element={<WarningLightsPage />} />
            </Route>
          </Route>

          <Route element={<RoleRoute allow={[ROLES.PROVIDER]} />}>
            <Route path="/provider" element={<DashboardLayout />}>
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
          </Route>

          <Route element={<RoleRoute allow={[ROLES.PARTNER]} />}>
            <Route path="/partner" element={<DashboardLayout />}>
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
          </Route>

          <Route element={<RoleRoute allow={[ROLES.ADMIN]} />}>
            <Route path="/admin" element={<DashboardLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="approvals" element={<AdminApprovalsPage />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="requests" element={<AdminRequestsPage />} />
              <Route path="requests/:id" element={<AdminRequestDetailPage />} />
              <Route path="receipts" element={<AdminReceiptsPage />} />
              <Route path="pricing" element={<AdminPricingPage />} />
              <Route path="sos" element={<AdminSosPage />} />
              <Route path="reviews" element={<AdminReviewsPage />} />
              {/* The same public leaderboard page as the customer's */}
              <Route path="leaderboard" element={<LeaderboardPage />} />
              <Route path="account" element={<ProfilePage />} />
            </Route>
          </Route>
        </Route>

        {/* ---------- Anything else ---------- */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}
