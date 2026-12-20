// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useLocation, useNavigate } from 'react-router-dom'
import { SOCKET_EVENTS } from '../../api/socket'
import { ROLES } from '../../config/roles'
import { selectRole } from '../../features/auth/authSlice'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notificationReceived,
  selectNotifications,
} from '../../features/notifications/notificationsSlice'
import { useSocket, useSocketEvent } from '../../hooks/useSocket'
import { useToast } from '../../hooks/useToast'
import { timeAgo } from '../../utils/format'
import { Icon3D } from '../Icon3D/Icon3D'
import { Skeleton } from '../Skeleton/Skeleton'
import styles from './NotificationBell.module.scss'

// NotificationType (backend enum) -> 3D icon (components/Icon3D)
const TYPE_ICON = {
  REQUEST_STATUS: 'road',
  NEW_OFFER: 'live',
  PAYMENT: 'card',
  WALLET: 'banknote',
  REVIEW: 'star',
  RECEIPT_MISMATCH: 'receipt',
  RECEIPT_UNREADABLE: 'receipt',
  PROVIDER_FLAGGED: 'flag',
  SOS: 'sos',
}

const POLL_MS = 30_000

// Bell in the topbar with the unread count.
// Live: the "notification:new" socket event adds the row and shows a toast.
// Fallback: while the socket is NOT connected, the list is polled every 30 s
// (the backend saves every notification, so nothing is lost either way).
// Logo + sidebar animations: the bell WIGGLES when a new notification
// arrives live, the unread badge POPS in (again when the number changes),
// and the list scales + fades in. A new `key` makes React create a fresh
// element, and a fresh element plays its CSS animation from the start.
export function NotificationBell() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const toast = useToast()
  const role = useSelector(selectRole)
  const { items, unreadCount, status } = useSelector(selectNotifications)
  const { connected } = useSocket()
  const [open, setOpen] = useState(false)
  // How many notifications arrived live: the bell icon's key (0 = no wiggle yet)
  const [rings, setRings] = useState(0)
  const wrapperRef = useRef(null)

  // First load, and again each time the socket (re)connects, to catch up on
  // anything that arrived while it was down
  useEffect(() => {
    dispatch(fetchNotifications())
  }, [dispatch, connected])

  useEffect(() => {
    if (connected) return undefined
    const timer = setInterval(() => dispatch(fetchNotifications()), POLL_MS)
    return () => clearInterval(timer)
  }, [connected, dispatch])

  useSocketEvent(SOCKET_EVENTS.NOTIFICATION_NEW, (notification) => {
    dispatch(notificationReceived(notification))
    setRings((count) => count + 1) // the bell wiggles
    // No toast when the page on screen already shows it (the open request,
    // or a wallet change on the wallet page): no double pop-ups. It still
    // goes in the bell's list.
    const requestId = notification.data?.requestId
    if (requestId && pathname.endsWith(`/requests/${requestId}`)) return
    if (notification.type === 'WALLET' && pathname.endsWith('/wallet')) return
    // Day 10: a provider's job page shows its own toasts, and a new offer
    // already opens the big offer card with the 45 s ring
    if (requestId && pathname.endsWith(`/jobs/${requestId}`)) return
    if (notification.type === 'NEW_OFFER' && role === ROLES.PROVIDER) return
    toast.info(notification.body, notification.title)
  })

  // Close on a click outside, or Escape
  useEffect(() => {
    if (!open) return undefined
    const onClick = (event) => !wrapperRef.current?.contains(event.target) && setOpen(false)
    const onKey = (event) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const openNotification = (notification) => {
    if (!notification.read) dispatch(markNotificationRead(notification.id))
    setOpen(false)
    // Customers jump to the request; Day 10: providers to the job (or to
    // the dashboard for an offer: the job is not theirs until they accept)
    const requestId = notification.data?.requestId
    if (requestId && role === ROLES.CUSTOMER) navigate(`/customer/requests/${requestId}`)
    if (requestId && role === ROLES.PROVIDER) {
      navigate(notification.type === 'NEW_OFFER' ? '/provider' : `/provider/jobs/${requestId}`)
    }
  }

  const badge = unreadCount > 9 ? '9+' : unreadCount

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <button
        type="button"
        className={styles.bell}
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="true"
        aria-expanded={open}
        // the name must contain what is drawn on screen ("9+"), so voice
        // control users can say "click Notifications 9+" (WCAG 2.5.3)
        aria-label={`Notifications, ${badge} unread`}
      >
        <i
          key={rings}
          className={`bi ${unreadCount ? 'bi-bell-fill' : 'bi-bell'} ${styles.bellIcon} ${rings ? styles.wiggle : ''}`}
          aria-hidden="true"
        />
        {unreadCount > 0 && (
          <span key={badge} className={styles.badge} aria-hidden="true">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div className={`dropdown-menu dropdown-menu-end show ${styles.menu}`}>
          <div className={styles.header}>
            <strong>Notifications</strong>
            <span className={`${styles.live} ${connected ? styles.on : ''}`}>{connected ? 'Live' : 'Offline'}</span>
            {unreadCount > 0 && (
              <button type="button" className={styles.readAll} onClick={() => dispatch(markAllNotificationsRead())}>
                Mark all read
              </button>
            )}
          </div>

          {status === 'loading' ? (
            <div className="p-3" aria-busy="true">
              <Skeleton height={14} width="70%" className="mb-2" />
              <Skeleton height={12} />
            </div>
          ) : items.length === 0 ? (
            <p className={styles.empty}>
              <i className="bi bi-bell-slash" aria-hidden="true" /> You are all caught up.
            </p>
          ) : (
            <ul className={styles.list}>
              {items.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    className={`${styles.item} ${notification.read ? '' : styles.unread}`}
                    onClick={() => openNotification(notification)}
                  >
                    <span className={`${styles.icon} ${notification.type === 'SOS' ? styles.sos : ''}`}>
                      <Icon3D name={TYPE_ICON[notification.type] ?? 'info'} size={26} float={false} />
                    </span>
                    <span className="min-w-0">
                      <span className={styles.title}>{notification.title}</span>
                      <span className={styles.body}>{notification.body}</span>
                      <time className={styles.time} dateTime={notification.createdAt}>
                        {timeAgo(notification.createdAt)}
                      </time>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
