// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import styles from './OfflineBanner.module.scss'

// Yellow banner at the top while the browser has no internet
// (useOnlineStatus custom hook). Emergency numbers still work offline.
export function OfflineBanner() {
  const online = useOnlineStatus()
  if (online) return null

  return (
    <div className={styles.banner} role="alert">
      <i className="bi bi-wifi-off" aria-hidden="true" />
      <span>
        You are offline. Hamraah will reconnect automatically. In an emergency call <strong>1122</strong> or{' '}
        <strong>15</strong>.
      </span>
    </div>
  )
}
