// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import { BrandLogo } from '../../components/BrandLogo/BrandLogo'
import { Footer } from '../../components/Footer/Footer'
import { homeForRole } from '../../config/roles'
import { selectAuth } from '../../features/auth/authSlice'
import styles from './NotFound.module.scss'

// 404: the route="*" catch-all of AppRoutes, for any unknown URL
export default function NotFound() {
  const navigate = useNavigate()
  const { user, role } = useSelector(selectAuth)

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <BrandLogo />
      </header>

      <main className={styles.main} id="main-content">
        <div className={styles.code} aria-hidden="true">
          4
          <span className={styles.wheel}>
            <i className="bi bi-vinyl-fill" />
          </span>
          4
        </div>
        <h1 className={styles.title}>This road doesn’t go anywhere</h1>
        <p className={styles.text}>
          The page you are looking for was moved, removed or never existed. Let us get you back on track.
        </p>
        <div className={styles.actions}>
          <Link to={user ? homeForRole(role) : '/'} className="btn btn-primary btn-lg">
            <i className="bi bi-house-door-fill me-1" aria-hidden="true" /> {user ? 'My dashboard' : 'Home page'}
          </Link>
          <button type="button" className="btn btn-outline-secondary btn-lg" onClick={() => navigate(-1)}>
            <i className="bi bi-arrow-left me-1" aria-hidden="true" /> Go back
          </button>
        </div>
      </main>

      <Footer variant="compact" />
    </div>
  )
}
