// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Outlet } from 'react-router-dom'
import { Footer } from '../components/Footer/Footer'
import { Sidebar } from '../components/Sidebar/Sidebar'
import { Topbar } from '../components/Topbar/Topbar'
import { ROLE_INFO } from '../config/roles'
import { selectAuth } from '../features/auth/authSlice'
import { greeting } from '../utils/format'
import styles from './DashboardLayout.module.scss'

// Shared frame of the 4 dashboards: navy sidebar + topbar + content.
// The role decides the sidebar links; the page itself comes through <Outlet />.
export function DashboardLayout() {
  const { user, role } = useSelector(selectAuth)
  // Phones: is the sidebar drawer open? (Sidebar closes it when a link is clicked)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const firstName = user?.name?.split(' ')[0] ?? ''

  return (
    <div className={styles.shell}>
      <Sidebar role={role} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className={styles.main}>
        <Topbar
          title={`${greeting()}, ${firstName}`}
          subtitle={`${ROLE_INFO[role]?.label ?? ''} dashboard · ${user?.city ?? ''}`}
          onMenuClick={() => setSidebarOpen(true)}
        />
        <main className={styles.content} id="main-content">
          <Outlet />
        </main>
        <Footer variant="compact" />
      </div>
    </div>
  )
}
