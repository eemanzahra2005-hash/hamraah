// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Outlet } from 'react-router-dom'
import { AppNavbar } from '../components/AppNavbar/AppNavbar'
import { Footer } from '../components/Footer/Footer'

// Layout of the public pages: navbar on top, the page in the middle,
// footer at the bottom. <Outlet /> is where React Router draws the child
// route (e.g. the landing page), so the navbar is written only once.
export function PublicLayout() {
  return (
    <div className="d-flex flex-column min-vh-100">
      <AppNavbar />
      <main className="flex-grow-1" id="main-content">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
