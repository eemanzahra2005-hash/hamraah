// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { useLocation } from 'react-router-dom'
import { tokenStorage } from './api/tokenStorage'
import { ErrorBoundary } from './components/ErrorBoundary/ErrorBoundary'
import { OfflineBanner } from './components/OfflineBanner/OfflineBanner'
import { PwaPrompts } from './components/PwaPrompts/PwaPrompts'
import { TopProgress } from './components/TopProgress/TopProgress'
import { fetchMe } from './features/auth/authSlice'
import ServerError from './pages/ServerError/ServerError'
import { AppRoutes } from './routes/AppRoutes'
import { hideBootScreen } from './utils/bootScreen'

// Root component.
// 1. On start-up: if tokens were saved by an earlier visit, ask the backend
//    who they belong to (GET /auth/me). Protected pages wait for the answer.
// 2. Scroll to the top when the page changes (React Router does not).
// 3. Offline banner + every route.
// 4. Day 13: an ErrorBoundary around every route (a crash shows the friendly
//    500 page instead of a white screen; changing the URL clears it) and the
//    PWA prompts (install, "new version available").
// 5. Logo + sidebar animations: after the first paint, the start-up screen
//    of index.html (the logo drawing itself) fades out into the app.
// 6. UI round "professional tables": the thin progress bar at the top of
//    the window (page changes and data loading), for every page.
export default function App() {
  const dispatch = useDispatch()
  const { pathname } = useLocation()

  // useEffect runs after React has painted, so the app is already on screen
  // under the start-up screen when it starts fading
  useEffect(() => {
    hideBootScreen()
  }, [])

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
      <TopProgress />
      <OfflineBanner />
      <PwaPrompts />
      <ErrorBoundary resetKey={pathname} fallback={({ error }) => <ServerError error={error} />}>
        <AppRoutes />
      </ErrorBoundary>
    </>
  )
}
