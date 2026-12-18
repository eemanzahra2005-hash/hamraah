// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useId, useState } from 'react'
import { getErrorMessage } from '../../api/errors'
import { partnersApi } from '../../api/partnersApi'
import { checkDocumentFile } from '../../config/providerDocuments'
import { useToast } from '../../hooks/useToast'
import { backendFileUrl } from '../../utils/format'
import providerStyles from '../provider/Provider.module.scss'
import { BUSINESS_DOCUMENT } from './partnerConfig'

const isImageUrl = (url) => /\.(jpe?g|png|webp)$/i.test(url ?? '')

// Day 11: the business document (licence or registration), the same slot
// as a provider's CNIC/licence upload (Day 10 DocumentSlot):
// choose -> checked here (type + 3 MB) -> preview -> sent at once with a
// progress bar -> POST /api/partners/me/documents (multipart "document").
// The server answers with the whole business, given to onUploaded().
// Uploading while REJECTED sends the application again (back to PENDING).
export function BusinessDocument({ url, onUploaded, rejected = false }) {
  const toast = useToast()
  const inputId = useId()
  const [preview, setPreview] = useState(null) // object URL of the chosen image
  const [fileName, setFileName] = useState('')
  const [progress, setProgress] = useState(null) // null = not uploading, else 0-100
  const [error, setError] = useState('')
  const slot = BUSINESS_DOCUMENT

  // Free the object URL when another file is chosen or the slot closes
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
      const business = await partnersApi.uploadDocument(file, setProgress)
      onUploaded(business)
      toast.success(
        rejected ? 'Your application is back in the review queue.' : 'An admin will check it soon.',
        'Document uploaded',
      )
    } catch (failure) {
      setError(getErrorMessage(failure)) // e.g. 400 wrong file type, 413 too big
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
    <div
      className={`${providerStyles.docSlot} ${done && !rejected ? providerStyles.docDone : ''} ${
        error || rejected ? providerStyles.docError : ''
      }`}
    >
      <div className={providerStyles.docThumb}>
        {shown ? (
          <img src={shown} alt={`${slot.label} preview`} />
        ) : url ? (
          <i className="bi bi-file-earmark-pdf" aria-hidden="true" />
        ) : (
          <i className={`bi ${slot.icon}`} aria-hidden="true" />
        )}
      </div>

      <div className={providerStyles.docBody}>
        <div className="d-flex align-items-center gap-2">
          <strong className="flex-grow-1">{slot.label}</strong>
          {rejected ? (
            <span className="badge rounded-pill text-bg-danger">Needs a new file</span>
          ) : done ? (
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
          {slot.typesLabel}, at most {slot.maxMb} MB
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
            className={`visually-hidden ${providerStyles.docInput}`}
            accept={slot.accept.join(',')}
            onChange={choose}
            disabled={uploading}
            aria-describedby={`${inputId}-limits`}
          />
          <label
            htmlFor={inputId}
            className={`btn btn-sm ${done && !rejected ? 'btn-outline-primary' : 'btn-primary'} ${
              uploading ? 'disabled' : ''
            }`}
          >
            <i className={`bi ${url ? 'bi-arrow-repeat' : 'bi-upload'} me-1`} aria-hidden="true" />
            {url ? 'Replace' : 'Choose file'}
          </label>
          {url && (
            <a href={backendFileUrl(url)} target="_blank" rel="noreferrer" className="btn btn-sm btn-link px-0">
              View current file
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
