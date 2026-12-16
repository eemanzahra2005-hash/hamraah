// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useSelector } from 'react-redux'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { PageLoader } from '../components/PageLoader/PageLoader'
import { canOpenPath, homeForRole } from '../config/roles'
import { selectAuth } from '../features/auth/authSlice'

// The opposite of ProtectedRoute: /login and /register are only for visitors.
//
// This is also THE place of the "redirect after login by role": as soon as
// login or register puts a user in Redux, this component re-renders and
// sends them on:
// - back to the page they wanted before login (ProtectedRoute saved it in
//   location.state.from), if that page belongs to their role
// - otherwise to their role's dashboard (/customer, /provider, /partner, /admin)
export function GuestRoute() {
  const { user, role, sessionChecked } = useSelector(selectAuth)
  const location = useLocation()

  if (!sessionChecked) return <PageLoader label="Checking your session…" />

  if (user) {
    const from = location.state?.from
    return <Navigate to={canOpenPath(role, from) ? from : homeForRole(role)} replace />
  }

  return <Outlet />
}
