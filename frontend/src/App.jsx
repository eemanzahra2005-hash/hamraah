// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { useLocation } from 'react-router-dom'
import { tokenStorage } from './api/tokenStorage'
import { OfflineBanner } from './components/OfflineBanner/OfflineBanner'
import { fetchMe } from './features/auth/authSlice'
import { AppRoutes } from './routes/AppRoutes'

// Root component.
// 1. On start-up: if tokens were saved by an earlier visit, ask the backend
//    who they belong to (GET /auth/me). Protected pages wait for the answer.
// 2. Scroll to the top when the page changes (React Router does not).
// 3. Offline banner + every route.
export default function App() {
  const dispatch = useDispatch()
  const { pathname } = useLocation()

  useEffect(() => {
    if (tokenStorage.hasSession()) dispatch(fetchMe())
  }, [dispatch])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <>
      {/* Keyboard users can jump over the navigation straight to the page */}
      <a
        href="#main-content"
        className="visually-hidden-focusable btn btn-primary position-absolute m-2"
        style={{ zIndex: 2000 }}
      >
        Skip to content
      </a>
      <OfflineBanner />
      <AppRoutes />
    </>
  )
}
