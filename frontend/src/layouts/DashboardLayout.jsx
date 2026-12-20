// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Outlet, useLocation } from 'react-router-dom'
import { BottomNav } from '../components/BottomNav/BottomNav'
import { CommandPaletteHost } from '../components/CommandPalette/CommandPaletteHost'
import { ErrorBoundary } from '../components/ErrorBoundary/ErrorBoundary'
import { PageError } from '../components/ErrorBoundary/PageError'
import { Footer } from '../components/Footer/Footer'
import { PageTransition } from '../components/PageTransition/PageTransition'
import { Sidebar } from '../components/Sidebar/Sidebar'
import { Topbar } from '../components/Topbar/Topbar'
import { bottomNavItems, pageTitle } from '../config/navigation'
import { ROLE_INFO } from '../config/roles'
import { SocketProvider } from '../context/SocketProvider'
import { selectAuth } from '../features/auth/authSlice'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useSidebarCollapsed } from '../hooks/useSidebarCollapsed'
import { greeting } from '../utils/format'
import styles from './DashboardLayout.module.scss'

// Shared frame of the 4 dashboards: navy sidebar + topbar + content.
// The role decides the sidebar links; the page itself comes through <Outlet />.
// Day 8: SocketProvider opens ONE live connection for everything inside
// (notification bell, request page), only once the user is logged in.
// Day 10: roles with "bottom" links (the provider) also get a tab bar at the
// bottom of the screen on phones (BottomNav).
// Day 13: the browser tab title follows the page (useDocumentTitle), and an
// ErrorBoundary around the page keeps the sidebar working if a page crashes.
// UI animations: PageTransition fades + slides each new page in.
// Logo + sidebar animations: computers can collapse the sidebar to icons
// (saved in localStorage). The page then gets the freed space. Its margin
// changes ONCE, at the click, and a CSS animation slides it from where it
// was to the new place with transform only ("FLIP": First, Last, Invert,
// Play), in step with the sidebar. data-sidebar-move says which way, so
// the right keyframes run; it is empty on the first load (no animation).
export function DashboardLayout() {
  const { user, role } = useSelector(selectAuth)
  // Phones: is the sidebar drawer open? (Sidebar closes it when a link is clicked)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsed, setCollapsed] = useSidebarCollapsed()
  const [sidebarMove, setSidebarMove] = useState(null) // 'collapse' | 'expand' after a click

  const toggleSidebar = () => {
    setSidebarMove(collapsed ? 'expand' : 'collapse')
    setCollapsed(!collapsed)
  }

  // Fix: maps. Tell every map that the page width changed (MapAutoResize
  // re-measures, so no grey tiles appear in the freed space). Its
  // animationend listener catches the end of the slide as well.
  useEffect(() => {
    window.dispatchEvent(new Event('hm:layout'))
  }, [collapsed])

  const { pathname } = useLocation()

  const firstName = user?.name?.split(' ')[0] ?? ''
  const subPage = pageTitle(role, pathname) // e.g. "My requests", null on the home page
  const title = subPage ?? `${greeting()}, ${firstName}`
  const hasBottomNav = bottomNavItems(role).length > 0
  // "My requests · Hamraah", or "Customer dashboard · Hamraah" on the home page
  useDocumentTitle(subPage ?? `${ROLE_INFO[role]?.label ?? ''} dashboard`)

  return (
    <SocketProvider>
      <div
        className={styles.shell}
        data-sidebar={collapsed ? 'collapsed' : 'expanded'}
        data-sidebar-move={sidebarMove ?? undefined}
      >
        <Sidebar
          role={role}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          collapsed={collapsed}
          onToggleCollapse={toggleSidebar}
        />

        <div className={`${styles.main} ${hasBottomNav ? styles.withBottomNav : ''}`}>
          <Topbar
            title={title}
            subtitle={`${ROLE_INFO[role]?.label ?? ''} dashboard · ${user?.city ?? ''}`}
            onMenuClick={() => setSidebarOpen(true)}
            menuOpen={sidebarOpen}
          />
          <main className={styles.content} id="main-content">
            {/* resetKey: opening another page clears a previous crash */}
            <ErrorBoundary resetKey={pathname} fallback={(props) => <PageError {...props} />}>
              <PageTransition>
                <Outlet />
              </PageTransition>
            </ErrorBoundary>
          </main>
          <Footer variant="compact" />
        </div>
        <BottomNav role={role} />
        {/* UI round: Ctrl+K command palette (jump to a page, find a request) */}
        <CommandPaletteHost role={role} />
      </div>
    </SocketProvider>
  )
}
