// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import { ROLE_INFO } from '../../config/roles'
import { logout, selectAuth } from '../../features/auth/authSlice'
import { useToast } from '../../hooks/useToast'
import { initials } from '../../utils/format'
import { ConfirmModal } from '../ConfirmModal/ConfirmModal'
import styles from './ProfileDropdown.module.scss'

// Avatar button -> menu with the user's name, role, dashboard link and
// "Log out" (asks first with ConfirmModal).
// Opened and closed with React state; closes on outside click and Escape.
export function ProfileDropdown({ tone = 'auto' }) {
  const { user, role } = useSelector(selectAuth)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const wrapperRef = useRef(null)

  // Close when clicking anywhere outside the dropdown, or on Escape
  useEffect(() => {
    if (!open) return undefined
    const onClick = (event) => {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const askLogout = () => {
    setOpen(false)
    setConfirming(true)
  }

  // useCallback: ConfirmModal's Escape listener depends on this function
  const cancelLogout = useCallback(() => setConfirming(false), [])

  const confirmLogout = async () => {
    setLoggingOut(true)
    await dispatch(logout())
    setLoggingOut(false)
    setConfirming(false)
    toast.info('You have been logged out. See you on the road!', 'Logged out')
    navigate('/', { replace: true })
  }

  if (!user) return null
  const info = ROLE_INFO[role]

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <button
        type="button"
        className={`${styles.trigger} ${tone === 'light' ? styles.light : ''}`}
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className={styles.avatar} aria-hidden="true">
          {initials(user.name)}
        </span>
        <span className={styles.who}>
          <span className={styles.name}>{user.name.split(' ')[0]}</span>
          <span className={styles.role}>{info?.label}</span>
        </span>
        <i className={`bi bi-chevron-down ${styles.chevron} ${open ? styles.rotated : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div className={`dropdown-menu dropdown-menu-end show ${styles.menu}`} role="menu">
          <div className={styles.header}>
            <span className={`${styles.avatar} ${styles.avatarLg}`} aria-hidden="true">
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <div className={styles.fullName}>{user.name}</div>
              <div className={styles.email}>{user.email}</div>
              <span className={`badge rounded-pill text-bg-primary mt-1 ${styles.badge}`}>
                <i className={`bi ${info?.icon} me-1`} aria-hidden="true" />
                {info?.label}
              </span>
            </div>
          </div>
          <div className="dropdown-divider" />
          <Link to={info?.home ?? '/'} className="dropdown-item" role="menuitem" onClick={() => setOpen(false)}>
            <i className="bi bi-grid-1x2" aria-hidden="true" /> My dashboard
          </Link>
          {/* Day 8: only customers have a profile page so far */}
          {user.role === 'CUSTOMER' && (
            <Link to="/customer/profile" className="dropdown-item" role="menuitem" onClick={() => setOpen(false)}>
              <i className="bi bi-person-circle" aria-hidden="true" /> My profile
            </Link>
          )}
          <Link to="/" className="dropdown-item" role="menuitem" onClick={() => setOpen(false)}>
            <i className="bi bi-house" aria-hidden="true" /> Home page
          </Link>
          <div className="dropdown-divider" />
          <button type="button" className="dropdown-item text-danger" role="menuitem" onClick={askLogout}>
            <i className="bi bi-box-arrow-right" aria-hidden="true" /> Log out
          </button>
        </div>
      )}

      <ConfirmModal
        show={confirming}
        title="Log out of Hamraah?"
        message="You will need your email and password to sign in again."
        confirmLabel="Log out"
        variant="danger"
        icon="bi-box-arrow-right"
        loading={loggingOut}
        onConfirm={confirmLogout}
        onCancel={cancelLogout}
      />
    </div>
  )
}
