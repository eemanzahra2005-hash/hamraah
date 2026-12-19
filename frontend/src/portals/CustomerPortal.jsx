// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Route, Routes } from 'react-router-dom'
import { DashboardLayout } from '../layouts/DashboardLayout'
import NotFound from '../pages/NotFound/NotFound'
import ContactsPage from '../pages/customer/ContactsPage'
import LeaderboardPage from '../pages/customer/LeaderboardPage'
import ProfilePage from '../pages/customer/ProfilePage'
import RequestDetailPage from '../pages/customer/RequestDetailPage'
import RequestsPage from '../pages/customer/RequestsPage'
import VehiclesPage from '../pages/customer/VehiclesPage'
import WalletPage from '../pages/customer/WalletPage'
import BookingWizard from '../pages/customer/booking/BookingWizard'
import WarningLightsPage from '../pages/customer/warning-lights/WarningLightsPage'
import CustomerDashboard from '../pages/dashboards/CustomerDashboard'

// Day 13: the customer portal as ONE code-split chunk.
// AppRoutes loads this file with React.lazy() at /customer/*, so a visitor
// of the landing page (or a provider) never downloads the customer pages.
// Inside, the pages are normal imports: once the portal is open, moving
// between its pages is instant (no new download, no loader).
// The paths are relative to /customer ("book" = /customer/book).
// The heavy parts stay lazy on their own: the Leaflet maps (LocationPicker,
// TrackingMap) are React.lazy() inside the pages that show them.
export default function CustomerPortal() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route index element={<CustomerDashboard />} />
        <Route path="book" element={<BookingWizard />} />
        <Route path="requests" element={<RequestsPage />} />
        <Route path="requests/:id" element={<RequestDetailPage />} />
        <Route path="vehicles" element={<VehiclesPage />} />
        <Route path="contacts" element={<ContactsPage />} />
        <Route path="wallet" element={<WalletPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="leaderboard" element={<LeaderboardPage />} />
        {/* Day 12: the dashboard warning-light detector */}
        <Route path="warning-lights" element={<WarningLightsPage />} />
      </Route>
      {/* /customer/anything-else: the full-page 404 */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
