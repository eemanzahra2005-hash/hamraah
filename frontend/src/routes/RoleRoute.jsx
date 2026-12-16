// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useSelector } from 'react-redux'
import { Navigate, Outlet } from 'react-router-dom'
import { homeForRole } from '../config/roles'
import { selectRole } from '../features/auth/authSlice'

// Guard for role-specific pages (the frontend twin of the backend's
// @Roles() + RolesGuard). Used INSIDE ProtectedRoute, so a user exists here.
//
//   <Route element={<RoleRoute allow={['ADMIN']} />}> ...admin pages... </Route>
//
// A customer who types /admin is sent back to their own dashboard.
export function RoleRoute({ allow }) {
  const role = useSelector(selectRole)

  if (!allow.includes(role)) {
    return <Navigate to={homeForRole(role)} replace />
  }

  return <Outlet />
}
