// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import { StatusPage } from '../../components/StatusPage/StatusPage'
import { homeForRole } from '../../config/roles'
import { selectAuth } from '../../features/auth/authSlice'

// 404: the route="*" catch-all of AppRoutes (and of every portal), for any
// unknown URL. Day 13: drawn by the shared StatusPage (same look as the 500).
export default function NotFound() {
  const navigate = useNavigate()
  const { user, role } = useSelector(selectAuth)

  return (
    <StatusPage
      code="404"
      title="This road doesn’t go anywhere"
      docTitle="Page not found"
      text="The page you are looking for was moved, removed or never existed. Let us get you back on track."
      actions={
        <>
          <Link to={user ? homeForRole(role) : '/'} className="btn btn-primary btn-lg">
            <i className="bi bi-house-door-fill me-1" aria-hidden="true" /> {user ? 'My dashboard' : 'Home page'}
          </Link>
          <button type="button" className="btn btn-outline-secondary btn-lg" onClick={() => navigate(-1)}>
            <i className="bi bi-arrow-left me-1" aria-hidden="true" /> Go back
          </button>
        </>
      }
    />
  )
}
