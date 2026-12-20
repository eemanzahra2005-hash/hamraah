// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { lockScroll } from '../../utils/scrollLock'
import styles from './Modal.module.scss'

// General dialog for forms and results (add vehicle, top-up, SOS help...).
// Same idea as ConfirmModal: React state + Bootstrap's modal CSS, drawn in a
// portal at the end of <body>.
//
// Accessibility: role="dialog" + aria-modal, the title labels it, Escape and
// a click on the dark backdrop close it (unless `busy`), and the first field
// inside gets the keyboard focus when it opens.
export function Modal({ show, title, icon, onClose, busy = false, size, footer, children }) {
  const titleId = useId()
  const dialogRef = useRef(null)
  // Day 11 fix (same as ConfirmModal): the newest onClose/busy in a ref, so
  // the focus is set only when the dialog OPENS, not on every re-render
  // of a parent that passes a new onClose function each time
  const latest = useRef({ onClose, busy })
  useEffect(() => {
    latest.current = { onClose, busy }
  })

  useEffect(() => {
    if (!show) return undefined
    const first = dialogRef.current?.querySelector('input, select, textarea, button:not([data-modal-close])')
    first?.focus()
    const onKey = (event) => event.key === 'Escape' && !latest.current.busy && latest.current.onClose()
    document.addEventListener('keydown', onKey)
    const unlock = lockScroll() // UI round: counted, works with the drawer under it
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
        onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}
      >
        <div
          ref={dialogRef}
          className={`modal-dialog modal-dialog-centered modal-dialog-scrollable ${size ? `modal-${size}` : ''} ${styles.dialog}`}
        >
          <div className="modal-content border-0">
            <div className={`modal-header ${styles.header}`}>
              {icon && (
                <span className="icon-tile" aria-hidden="true">
                  <i className={`bi ${icon}`} aria-hidden="true" />
                </span>
              )}
              <h2 id={titleId} className="modal-title h5 mb-0">
                {title}
              </h2>
              <button
                type="button"
                className="btn-close ms-auto"
                aria-label="Close"
                onClick={onClose}
                disabled={busy}
                data-modal-close
              />
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className={`modal-footer ${styles.footer}`}>{footer}</div>}
          </div>
        </div>
      </div>
    </>,
    document.body,
  )
}
