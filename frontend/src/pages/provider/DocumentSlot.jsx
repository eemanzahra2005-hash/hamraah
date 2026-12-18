// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useId, useState } from 'react'
import { getErrorMessage } from '../../api/errors'
import { providerApi } from '../../api/providerApi'
import { MAX_DOCUMENT_MB, checkDocumentFile } from '../../config/providerDocuments'
import { useToast } from '../../hooks/useToast'
import { backendFileUrl } from '../../utils/format'
import styles from './Provider.module.scss'

const isImageUrl = (url) => /\.(jpe?g|png|webp)$/i.test(url ?? '')

// Day 10: ONE document of the onboarding (CNIC front/back, licence, photo).
// Choosing a file: checked here first (type + 3 MB, same rules as the
// backend), shown as a preview, then sent at once with a progress bar:
//   POST /api/providers/me/documents?type=CNIC_FRONT  (multipart "document")
// The server answers with my whole profile, given to onUploaded(profile).
// Used by the onboarding wizard and the profile page.
export function DocumentSlot({ slot, url, onUploaded, disabled = false }) {
  const toast = useToast()
  const inputId = useId()
  const [preview, setPreview] = useState(null) // object URL of the chosen image
  const [fileName, setFileName] = useState('')
  const [progress, setProgress] = useState(null) // null = not uploading, else 0-100
  const [error, setError] = useState('')

  // Free the object URL when a new file is chosen or the slot closes
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )

  const choose = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = '' // the same file can be chosen again after an error
    if (!file) return
    const problem = checkDocumentFile(slot, file)
    if (problem) {
      setError(problem)
      return
    }
    setError('')
    setFileName(file.name)
    setPreview(file.type.startsWith('image/') ? URL.createObjectURL(file) : null)
    setProgress(0)
    try {
      const profile = await providerApi.uploadDocument(slot.type, file, setProgress)
      onUploaded(profile)
      toast.success(`${slot.label} uploaded.`)
    } catch (failure) {
      // e.g. 400 "The profile photo must be a JPG, PNG or WEBP image (not a PDF)"
      setError(getErrorMessage(failure))
      setPreview(null)
      setFileName('')
    } finally {
      setProgress(null)
    }
  }

  const uploading = progress !== null
  const done = Boolean(url) && !uploading
  // The newest picture: the local preview first, else the saved image
  const shown = preview ?? (isImageUrl(url) ? backendFileUrl(url) : null)

  return (
    <div className={`${styles.docSlot} ${done ? styles.docDone : ''} ${error ? styles.docError : ''}`}>
      <div className={styles.docThumb}>
        {shown ? (
          <img src={shown} alt={`${slot.label} preview`} />
        ) : url ? (
          <i className="bi bi-file-earmark-pdf" aria-hidden="true" />
        ) : (
          <i className={`bi ${slot.icon}`} aria-hidden="true" />
        )}
      </div>

      <div className={styles.docBody}>
        <div className="d-flex align-items-center gap-2">
          <strong className="flex-grow-1">{slot.label}</strong>
          {done ? (
            <span className="badge rounded-pill text-bg-success">
              <i className="bi bi-check-lg me-1" aria-hidden="true" />
              Uploaded
            </span>
          ) : (
            <span className="badge rounded-pill text-bg-light border">Missing</span>
          )}
        </div>
        <span className="small text-muted-hm d-block">{slot.hint}</span>
        <span className="small text-muted-hm d-block" id={`${inputId}-limits`}>
          {slot.typesLabel}, at most {MAX_DOCUMENT_MB} MB
        </span>

        {uploading && (
          <div className="mt-2">
            <div
              className="progress"
              role="progressbar"
              aria-label={`Uploading ${slot.label}`}
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              style={{ height: 8 }}
            >
              <div
                className="progress-bar progress-bar-striped progress-bar-animated"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="small text-muted-hm">
              {fileName} · {progress < 100 ? `${progress}%` : 'Saving…'}
            </span>
          </div>
        )}

        {error && (
          <div className="small text-danger mt-1" role="alert">
            <i className="bi bi-exclamation-circle me-1" aria-hidden="true" />
            {error}
          </div>
        )}

        <div className="d-flex flex-wrap gap-2 mt-2">
          {/* The real input is hidden; its label is the button. The input
              stays in the tab order and its focus ring is drawn on the label */}
          <input
            id={inputId}
            type="file"
            className={`visually-hidden ${styles.docInput}`}
            accept={slot.accept.join(',')}
            onChange={choose}
            disabled={disabled || uploading}
            aria-describedby={`${inputId}-limits`}
          />
          <label
            htmlFor={inputId}
            className={`btn btn-sm ${done ? 'btn-outline-primary' : 'btn-primary'} ${disabled || uploading ? 'disabled' : ''}`}
          >
            <i className={`bi ${done ? 'bi-arrow-repeat' : 'bi-upload'} me-1`} aria-hidden="true" />
            {done ? 'Replace' : 'Choose file'}
          </label>
          {url && (
            <a href={backendFileUrl(url)} target="_blank" rel="noreferrer" className="btn btn-sm btn-link px-0">
              View
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
