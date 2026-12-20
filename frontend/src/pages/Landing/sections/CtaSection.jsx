// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { Reveal } from '../../../components/Reveal/Reveal'
import { homeForRole } from '../../../config/roles'
import { selectAuth } from '../../../features/auth/authSlice'
import styles from './CtaSection.module.scss'

// Call to action before the footer: sign up as a customer, or join as a
// provider / partner (the ?role= query string preselects the register form).
// UI animations: the box fades up when it scrolls into view (<Reveal>).
export function CtaSection() {
  const { user, role } = useSelector(selectAuth)

  return (
    <section className={styles.section} aria-labelledby="cta-title">
      <div className="container">
        <Reveal className={styles.box}>
          <div className={styles.text}>
            <h2 id="cta-title" className={styles.title}>
              Stuck on the road? Hamraah is one tap away.
            </h2>
            <p className={styles.subtitle}>
              Create a free account now, add your car or bike, and save your emergency contacts — before you need them.
            </p>
          </div>
          <div className={styles.actions}>
            {user ? (
              <Link to={homeForRole(role)} className="btn btn-light btn-lg">
                Go to my dashboard
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-light btn-lg">
                  Create free account
                </Link>
                <Link to="/register?role=PROVIDER" className="btn btn-glass btn-lg">
                  Join as a provider
                </Link>
              </>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
