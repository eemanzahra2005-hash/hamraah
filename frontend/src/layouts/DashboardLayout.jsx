// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Outlet, useLocation } from 'react-router-dom'
import { BottomNav } from '../components/BottomNav/BottomNav'
import { Footer } from '../components/Footer/Footer'
import { Sidebar } from '../components/Sidebar/Sidebar'
import { Topbar } from '../components/Topbar/Topbar'
import { bottomNavItems, pageTitle } from '../config/navigation'
import { ROLE_INFO } from '../config/roles'
import { SocketProvider } from '../context/SocketProvider'
import { selectAuth } from '../features/auth/authSlice'
import { greeting } from '../utils/format'
import styles from './DashboardLayout.module.scss'

// Shared frame of the 4 dashboards: navy sidebar + topbar + content.
// The role decides the sidebar links; the page itself comes through <Outlet />.
// Day 8: SocketProvider opens ONE live connection for everything inside
// (notification bell, request page), only once the user is logged in.
// Day 10: roles with "bottom" links (the provider) also get a tab bar at the
// bottom of the screen on phones (BottomNav).
export function DashboardLayout() {
  const { user, role } = useSelector(selectAuth)
  // Phones: is the sidebar drawer open? (Sidebar closes it when a link is clicked)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const { pathname } = useLocation()

  const firstName = user?.name?.split(' ')[0] ?? ''
  const title = pageTitle(role, pathname) ?? `${greeting()}, ${firstName}`
  const hasBottomNav = bottomNavItems(role).length > 0

  return (
    <SocketProvider>
      <div className={styles.shell}>
        <Sidebar role={role} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <div className={`${styles.main} ${hasBottomNav ? styles.withBottomNav : ''}`}>
          <Topbar
            title={title}
            subtitle={`${ROLE_INFO[role]?.label ?? ''} dashboard · ${user?.city ?? ''}`}
            onMenuClick={() => setSidebarOpen(true)}
          />
          <main className={styles.content} id="main-content">
            <Outlet />
          </main>
          <Footer variant="compact" />
        </div>
        <BottomNav role={role} />
      </div>
    </SocketProvider>
  )
}
