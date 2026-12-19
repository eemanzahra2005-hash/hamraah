// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useSelector } from 'react-redux'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { DashboardSkeleton } from '../components/DashboardSkeleton/DashboardSkeleton'
import { selectAuth } from '../features/auth/authSlice'

// Guard for every page that needs a logged-in user (the frontend twin of
// the backend's JwtAuthGuard).
// - tokens still being checked on page load -> wait (no flicker to /login).
//   Day 13: the wait shows the dashboard skeleton, the page the user is
//   about to see, instead of a full-page loader.
// - not logged in -> /login, remembering where the user wanted to go
// - logged in -> draw the child route (<Outlet />)
//
// Viva note: this only hides pages. The real protection is on the server,
// which answers 401/403 to any request without the right token and role.
export function ProtectedRoute() {
  const { user, sessionChecked } = useSelector(selectAuth)
  const location = useLocation()

  if (!sessionChecked) return <DashboardSkeleton label="Checking your session…" />

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}
