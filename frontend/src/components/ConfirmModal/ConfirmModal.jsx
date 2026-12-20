// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { lockScroll } from '../../utils/scrollLock'
import { LoadingButton } from '../LoadingButton/LoadingButton'
import styles from './ConfirmModal.module.scss'

// "Are you sure?" dialog (log out, cancel a request, delete a vehicle...).
// Day 8: optional children are shown under the message (e.g. the
// "why are you cancelling?" box) and confirmDisabled blocks the button.
// Built with React state + Bootstrap's modal CSS (no Bootstrap JavaScript),
// so React stays the only owner of the DOM.
//
// createPortal renders it at the end of <body>, outside the page layout,
// so no parent overflow or z-index can clip it.
export function ConfirmModal({
  show,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary', // 'danger' for destructive actions
  icon = 'bi-question-circle-fill',
  loading = false,
  confirmDisabled = false,
  children,
  onConfirm,
  onCancel,
}) {
  const titleId = useId()
  const cancelRef = useRef(null)
  // Day 11 fix: the newest onCancel/loading live in a ref, so the effect
  // below runs only when the dialog OPENS. Before, a parent that passed a
  // new onCancel function on every render re-ran it on every keystroke: the
  // focus jumped to Cancel and the next space "clicked" it (the dialog
  // closed while the admin was typing a note).
  const latest = useRef({ onCancel, loading })
  useEffect(() => {
    latest.current = { onCancel, loading }
  })

  useEffect(() => {
    if (!show) return undefined
    // Accessibility: focus the SAFE button first, close with Escape,
    // and stop the page behind from scrolling
    cancelRef.current?.focus()
    const onKey = (event) => event.key === 'Escape' && !latest.current.loading && latest.current.onCancel()
    document.addEventListener('keydown', onKey)
    // UI round: a COUNTED lock (utils/scrollLock.js), so closing this box
    // over the details drawer keeps the page behind the drawer still
    const unlock = lockScroll()
    return () => {
      document.removeEventListener('keydown', onKey)
      unlock()
    }
  }, [show])

  if (!show) return null

  return createPortal(
    <>
      <div className={`modal-backdrop show ${styles.backdrop}`} />
      <div
        className="modal d-block"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.target === event.currentTarget && !loading && onCancel()}
      >
        <div className={`modal-dialog modal-dialog-centered ${styles.dialog}`}>
          <div className="modal-content border-0">
            <div className="modal-body p-4 text-center">
              <div className={`${styles.icon} ${styles[variant]}`}>
                <i className={`bi ${icon}`} aria-hidden="true" />
              </div>
              <h2 id={titleId} className="h5 mb-2">
                {title}
              </h2>
              {message && <p className="text-muted-hm mb-0">{message}</p>}
              {children && <div className="text-start mt-3">{children}</div>}
            </div>
            <div className="modal-footer border-0 pt-0 px-4 pb-4 d-flex gap-2 flex-nowrap">
              <button
                ref={cancelRef}
                type="button"
                className="btn btn-outline-secondary flex-fill"
                onClick={onCancel}
                disabled={loading}
              >
                {cancelLabel}
              </button>
              <LoadingButton
                variant={variant}
                className="flex-fill"
                loading={loading}
                disabled={confirmDisabled}
                onClick={onConfirm}
              >
                {confirmLabel}
              </LoadingButton>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body,
  )
}
