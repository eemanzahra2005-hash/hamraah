// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import styles from './Toasts.module.scss'

const ICONS = {
  success: 'bi-check-circle-fill',
  danger: 'bi-x-octagon-fill',
  warning: 'bi-exclamation-triangle-fill',
  info: 'bi-info-circle-fill',
}

// Draws the toast list kept by ToastProvider (bottom-right on desktop,
// full width on phones). aria-live="polite": screen readers announce a new
// toast without interrupting what they are reading.
export function Toasts({ toasts, onDismiss }) {
  return (
    <div className={styles.region} aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast show ${styles.toast} ${styles[toast.variant]}`} role="status">
          <div className={styles.inner}>
            <i className={`bi ${ICONS[toast.variant] ?? ICONS.info} ${styles.icon}`} aria-hidden="true" />
            <div className={styles.text}>
              {toast.title && <strong className={styles.title}>{toast.title}</strong>}
              {toast.message && <div className={styles.message}>{toast.message}</div>}
              {/* Day 13: an optional button inside the toast (e.g. "Refresh") */}
              {toast.action && (
                <button
                  type="button"
                  className={`btn btn-sm btn-primary ${styles.action}`}
                  onClick={() => {
                    onDismiss(toast.id)
                    toast.action.onClick()
                  }}
                >
                  {toast.action.icon && <i className={`bi ${toast.action.icon} me-1`} aria-hidden="true" />}
                  {toast.action.label}
                </button>
              )}
            </div>
            <button type="button" className="btn-close" aria-label="Close" onClick={() => onDismiss(toast.id)} />
          </div>
        </div>
      ))}
    </div>
  )
}
