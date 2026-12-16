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
const ProviderDashboard = lazy(() => import('../pages/dashboards/ProviderDashboard'))
const PartnerDashboard = lazy(() => import('../pages/dashboards/PartnerDashboard'))
const AdminDashboard = lazy(() => import('../pages/dashboards/AdminDashboard'))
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
            </Route>
          </Route>

          <Route element={<RoleRoute allow={[ROLES.PROVIDER]} />}>
            <Route path="/provider" element={<DashboardLayout />}>
              <Route index element={<ProviderDashboard />} />
            </Route>
          </Route>

          <Route element={<RoleRoute allow={[ROLES.PARTNER]} />}>
            <Route path="/partner" element={<DashboardLayout />}>
              <Route index element={<PartnerDashboard />} />
            </Route>
          </Route>

          <Route element={<RoleRoute allow={[ROLES.ADMIN]} />}>
            <Route path="/admin" element={<DashboardLayout />}>
              <Route index element={<AdminDashboard />} />
            </Route>
          </Route>
        </Route>

        {/* ---------- Anything else ---------- */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}
