// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { DashboardSkeleton } from '../components/DashboardSkeleton/DashboardSkeleton'
import { PageLoader } from '../components/PageLoader/PageLoader'
import { ROLES } from '../config/roles'
import { PublicLayout } from '../layouts/PublicLayout'
import Landing from '../pages/Landing/Landing'
import { GuestRoute } from './GuestRoute'
import { ProtectedRoute } from './ProtectedRoute'
import { RoleRoute } from './RoleRoute'

// Code splitting: React.lazy() downloads a part of the app only when it is
// first needed. The landing page is the only page in the main bundle.
//
// Day 13: one chunk PER PORTAL. Each portal file (src/portals/) has the
// routes of one role; a customer never downloads the admin, provider or
// partner code, and the landing page downloads none of them (not even the
// dashboard frame with its live Socket.io connection).
const CustomerPortal = lazy(() => import('../portals/CustomerPortal'))
const ProviderPortal = lazy(() => import('../portals/ProviderPortal'))
const PartnerPortal = lazy(() => import('../portals/PartnerPortal'))
const AdminPortal = lazy(() => import('../portals/AdminPortal'))
// Public pages, each its own small chunk
const Login = lazy(() => import('../pages/Auth/Login'))
const Register = lazy(() => import('../pages/Auth/Register'))
const TrackPage = lazy(() => import('../pages/Track/TrackPage'))
const NotFound = lazy(() => import('../pages/NotFound/NotFound'))

// While a portal chunk downloads, Suspense shows the dashboard SKELETON
// (sidebar + cards in grey), so the page does not jump when it arrives
function Portal({ children }) {
  return <Suspense fallback={<DashboardSkeleton />}>{children}</Suspense>
}

// All the URLs of the app, as nested routes.
// A route without a path (element only) is a "layout route": it wraps its
// children, e.g. ProtectedRoute checks the login once for all 4 portals.
// "/customer/*" = /customer and everything below it: the rest of the URL is
// matched by the <Routes> inside CustomerPortal.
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

        {/* ---------- Logged in + the right role: one lazy portal each ---------- */}
        <Route element={<ProtectedRoute />}>
          <Route element={<RoleRoute allow={[ROLES.CUSTOMER]} />}>
            <Route
              path="/customer/*"
              element={
                <Portal>
                  <CustomerPortal />
                </Portal>
              }
            />
          </Route>
          <Route element={<RoleRoute allow={[ROLES.PROVIDER]} />}>
            <Route
              path="/provider/*"
              element={
                <Portal>
                  <ProviderPortal />
                </Portal>
              }
            />
          </Route>
          <Route element={<RoleRoute allow={[ROLES.PARTNER]} />}>
            <Route
              path="/partner/*"
              element={
                <Portal>
                  <PartnerPortal />
                </Portal>
              }
            />
          </Route>
          <Route element={<RoleRoute allow={[ROLES.ADMIN]} />}>
            <Route
              path="/admin/*"
              element={
                <Portal>
                  <AdminPortal />
                </Portal>
              }
            />
          </Route>
        </Route>

        {/* ---------- Anything else ---------- */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}
