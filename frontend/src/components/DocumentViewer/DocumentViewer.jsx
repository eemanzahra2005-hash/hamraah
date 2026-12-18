// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { backendFileUrl, isImageFile } from '../../utils/format'
import { Modal } from '../Modal/Modal'
import styles from './DocumentViewer.module.scss'

const ZOOMS = [1, 1.5, 2, 3]

// Day 11: the admin's document viewer (CNIC, licence, business licence,
// fuel receipt). Images can be zoomed (buttons, or a click on the picture)
// and scrolled when bigger than the window; a PDF is shown in the browser's
// own PDF viewer (<iframe>), with a link to open it in a new tab.
// The files are served by the backend from /uploads (no login needed for
// the file itself: its name is a random UUID).
export function DocumentViewer({ show, url, title, onClose }) {
  const [zoom, setZoom] = useState(0) // index into ZOOMS
  const src = backendFileUrl(url)
  const image = isImageFile(url)
  const close = () => {
    setZoom(0)
    onClose()
  }

  return (
    <Modal
      show={show}
      title={title}
      icon={image ? 'bi-image' : 'bi-file-earmark-pdf'}
      size="lg"
      onClose={close}
      footer={
        <>
          {image && (
            <div className="btn-group me-auto" role="group" aria-label="Zoom">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setZoom((value) => Math.max(0, value - 1))}
                disabled={zoom === 0}
                aria-label="Zoom out"
              >
                <i className="bi bi-zoom-out" aria-hidden="true" />
              </button>
              <span className="btn btn-outline-secondary btn-sm disabled" aria-live="polite">
                {Math.round(ZOOMS[zoom] * 100)}%
              </span>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setZoom((value) => Math.min(ZOOMS.length - 1, value + 1))}
                disabled={zoom === ZOOMS.length - 1}
                aria-label="Zoom in"
              >
                <i className="bi bi-zoom-in" aria-hidden="true" />
              </button>
            </div>
          )}
          <a href={src} target="_blank" rel="noreferrer" className="btn btn-outline-primary btn-sm">
            <i className="bi bi-box-arrow-up-right me-1" aria-hidden="true" /> Open in a new tab
          </a>
        </>
      }
    >
      {!url ? (
        <p className="text-muted-hm mb-0">No file was uploaded.</p>
      ) : image ? (
        <div className={styles.stage}>
          <button
            type="button"
            className={styles.zoomButton}
            onClick={() => setZoom((value) => (value + 1) % ZOOMS.length)}
            aria-label="Zoom (click again to zoom more, then back to 100%)"
          >
            <img src={src} alt={title} style={{ width: `${ZOOMS[zoom] * 100}%` }} className={styles.image} />
          </button>
        </div>
      ) : (
        <iframe src={src} title={title} className={styles.pdf} />
      )}
    </Modal>
  )
}

// A small clickable preview of a document (image thumbnail or PDF tile)
export function DocumentThumb({ url, label, onOpen }) {
  if (!url) {
    return (
      <span className={`${styles.thumb} ${styles.thumbMissing}`}>
        <i className="bi bi-file-earmark-x" aria-hidden="true" />
        <span>{label}: missing</span>
      </span>
    )
  }
  return (
    <button type="button" className={styles.thumb} onClick={onOpen} title={`View ${label}`}>
      {isImageFile(url) ? (
        <img src={backendFileUrl(url)} alt="" loading="lazy" />
      ) : (
        <i className="bi bi-file-earmark-pdf-fill" aria-hidden="true" />
      )}
      <span>{label}</span>
    </button>
  )
}
