// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../api/errors'
import { requestsApi } from '../../../api/requestsApi'
import { LoadingButton } from '../../../components/LoadingButton/LoadingButton'
import { Stars } from '../../../components/RatingInput/RatingInput'
import { useToast } from '../../../hooks/useToast'
import { backendFileUrl, formatDateTime, formatPKR, humanize, initials } from '../../../utils/format'
import { PROVIDER_VEHICLE_TYPES } from '../../../utils/validators'
import shared from '../Customer.module.scss'
import styles from './Request.module.scss'

// Small cards of the request page. Each one only SHOWS data from
// GET /api/requests/:id; the page decides when to show them.

// A card with a title row (same look on every panel of the page)
export function Panel({ title, icon, actions, children }) {
  return (
    // No height: 100% here (unlike shared.section): the panels are stacked
    // in a column and each one is only as tall as its content
    <section className="card">
      <div className={shared.sectionHeader}>
        <h3>
          {icon && <i className={`bi ${icon} me-2 text-primary`} aria-hidden="true" />}
          {title}
        </h3>
        {actions}
      </div>
      <div className={shared.sectionBody}>{children}</div>
    </section>
  )
}

// The 4-digit OTP. Only the customer ever receives it (the backend leaves it
// out for providers, partners and admins). The provider types it in after
// arriving, which proves the right person came.
export function OtpCard({ otp }) {
  if (!otp?.code) return null
  return (
    <Panel title="Your OTP" icon="bi-shield-lock-fill">
      {otp.verified ? (
        <p className="mb-0 text-success fw-semibold">
          <i className="bi bi-patch-check-fill me-1" aria-hidden="true" /> Verified: the provider entered your code.
        </p>
      ) : otp.locked ? (
        <p className="mb-0 text-danger">
          <i className="bi bi-lock-fill me-1" aria-hidden="true" />
          Locked after 5 wrong tries. If the person at your car cannot give the code, do not hand over anything; you can
          cancel without a fee.
        </p>
      ) : (
        <>
          <div className={styles.otp} aria-label={`OTP ${otp.code.split('').join(' ')}`}>
            {otp.code.split('').map((digit, index) => (
              <span key={index} className={styles.otpDigit} aria-hidden="true">
                {digit}
              </span>
            ))}
          </div>
          <p className="small text-muted-hm mb-0 text-center">{otp.tip}</p>
        </>
      )}
    </Panel>
  )
}

export function ProviderCard({ provider, partner }) {
  if (!provider) return null
  const vehicle = PROVIDER_VEHICLE_TYPES.find((option) => option.value === provider.vehicleType)?.label
  return (
    <Panel title="Your provider" icon="bi-person-badge-fill">
      <div className={styles.person}>
        <span className={styles.avatar} aria-hidden="true">
          {initials(provider.name)}
        </span>
        <div className="min-w-0 flex-grow-1">
          <div className="fw-bold">{provider.name}</div>
          {Number(provider.ratingCount) > 0 ? (
            <Stars value={provider.ratingAvg} count={provider.ratingCount} />
          ) : (
            <span className="small text-muted-hm">New provider</span>
          )}
          <div className="small text-muted-hm">{vehicle}</div>
        </div>
        {provider.phone && (
          <a
            href={`tel:${provider.phone}`}
            className="btn btn-outline-primary btn-sm"
            aria-label={`Call ${provider.name}`}
          >
            <i className="bi bi-telephone-fill" aria-hidden="true" /> Call
          </a>
        )}
      </div>
      {partner && (
        <p className="small text-muted-hm mt-3 mb-0">
          <i className={`bi ${partner.type === 'PETROL_PUMP' ? 'bi-fuel-pump' : 'bi-shop'} me-1`} aria-hidden="true" />
          From <strong>{partner.businessName}</strong>, {partner.address}
        </p>
      )}
    </Panel>
  )
}

// The public tracking link for family (frontend page /track/:shareToken,
// which reads GET /api/track/:shareToken: no login, no phone, no price)
export function ShareCard({ shareToken }) {
  const toast = useToast()
  const [copied, setCopied] = useState(false)
  if (!shareToken) return null
  const link = `${window.location.origin}/track/${shareToken}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      toast.success('Send it to family or friends so they can follow your help live.', 'Link copied')
      setTimeout(() => setCopied(false), 2500)
    } catch {
      toast.warning('Your browser blocked copying. Select the link and copy it by hand.')
    }
  }

  return (
    <Panel title="Share your trip" icon="bi-share-fill">
      <p className="small text-muted-hm">
        Family can follow the status and the provider&apos;s arrival time. The link stops working 2 hours after the job
        ends.
      </p>
      <div className="input-group input-group-sm">
        <input
          className="form-control"
          value={link}
          readOnly
          aria-label="Tracking link"
          onFocus={(e) => e.target.select()}
        />
        <button type="button" className="btn btn-primary" onClick={copy}>
          <i className={`bi ${copied ? 'bi-check2' : 'bi-clipboard'}`} aria-hidden="true" />{' '}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <a
        className="btn btn-sm btn-outline-success mt-2"
        href={`https://wa.me/?text=${encodeURIComponent(`Follow my Hamraah roadside help live: ${link}`)}`}
        target="_blank"
        rel="noreferrer"
      >
        <i className="bi bi-whatsapp" aria-hidden="true" /> Share on WhatsApp
      </a>
    </Panel>
  )
}

const RECEIPT_TONE = { MATCH: 'success', MISMATCH: 'danger', UNREADABLE: 'warning' }
const RECEIPT_TEXT = {
  MATCH: 'The pump receipt matches your order (within 5%).',
  MISMATCH: 'The pump receipt does not match your order. Hamraah support and the pump have been told.',
  UNREADABLE: 'The receipt photo could not be read clearly. Hamraah support will check it by hand.',
}

// The same limits as the backend (receipt-upload.ts): checked here first,
// so the customer gets the message before a 5 MB upload, not after it
const RECEIPT_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_RECEIPT_MB = 5

// FUEL only: the result of the OCR check of the pump receipt. The rider
// uploads the photo (POST /requests/:id/fuel-receipt); OCR reads the litres
// and the amount and compares them with the order.
// Day 9: the CUSTOMER may upload it too (e.g. the rider forgot), and may
// send a clearer photo when the last one was UNREADABLE.
export function ReceiptCheckCard({ check, status, requestId, onUploaded }) {
  if (!check) {
    if (status !== 'COMPLETED') return null
    return (
      <Panel title="Fuel receipt check" icon="bi-receipt">
        <p className="small text-muted-hm mb-0">
          <i className="bi bi-hourglass-split me-1" aria-hidden="true" />
          Waiting for the rider to upload the pump receipt. Hamraah reads it with OCR and checks the litres and the
          amount against your order.
        </p>
        <ReceiptUpload requestId={requestId} onUploaded={onUploaded} />
      </Panel>
    )
  }

  const decided = check.review?.status ?? check.status
  const tone = RECEIPT_TONE[decided]
  return (
    <Panel
      title="Fuel receipt check"
      icon="bi-receipt"
      actions={<span className={`badge rounded-pill text-bg-${tone}`}>{decided}</span>}
    >
      <p className={`small text-${tone}-emphasis mb-3`}>{RECEIPT_TEXT[decided]}</p>
      <div className={styles.compare}>
        <div>
          <span>Litres on receipt</span>
          <strong>{check.litresRead ?? '—'} L</strong>
          <small>Expected {check.expectedLitres} L</small>
        </div>
        <div>
          <span>Amount on receipt</span>
          <strong>{check.amountRead !== null ? formatPKR(check.amountRead) : '—'}</strong>
          <small>Expected {formatPKR(check.expectedAmount)}</small>
        </div>
      </div>
      {check.notes?.length > 0 && (
        <ul className="small text-muted-hm mt-3 mb-0 ps-3">
          {check.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      {check.review && (
        <p className="small mt-2 mb-0">
          <i className="bi bi-person-check me-1" aria-hidden="true" />
          Checked by Hamraah support on {formatDateTime(check.review.at)}: {check.review.note}
        </p>
      )}
      <a href={backendFileUrl(check.imageUrl)} target="_blank" rel="noreferrer" className="d-inline-block mt-3">
        <img src={backendFileUrl(check.imageUrl)} alt="Photo of the pump receipt" className={styles.receiptImage} />
      </a>
      <p className="small text-muted-hm mt-2 mb-0">
        Read on {formatDateTime(check.checkedAt)} · OCR confidence {check.ocrConfidence ?? '—'}% · tolerance{' '}
        {check.tolerancePercent}%
      </p>
      {check.status === 'UNREADABLE' && !check.review && status === 'COMPLETED' && (
        <ReceiptUpload requestId={requestId} onUploaded={onUploaded} again />
      )}
    </Panel>
  )
}

// The upload form: pick a photo, see a preview, send it, show the result
function ReceiptUpload({ requestId, onUploaded, again = false }) {
  const toast = useToast()
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // The preview is an object URL (the photo stays on the device). The
  // cleanup frees the OLD one when another photo is chosen, and the last one
  // when the card closes, so no memory leaks
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )

  const choose = (event) => {
    const picked = event.target.files?.[0] ?? null
    let problem = ''
    if (picked && !RECEIPT_TYPES.includes(picked.type)) problem = 'Choose a JPG, PNG or WEBP photo of the receipt.'
    else if (picked && picked.size > MAX_RECEIPT_MB * 1024 * 1024) {
      problem = `The photo must be ${MAX_RECEIPT_MB} MB or smaller.`
    }
    if (problem) event.target.value = ''
    const ok = problem ? null : picked
    setError(problem)
    setFile(ok)
    setPreview(ok ? URL.createObjectURL(ok) : null)
  }

  const upload = async (event) => {
    event.preventDefault()
    if (!file) return
    setBusy(true)
    try {
      // The answer is the request's receipt part: { requestId, receiptCheck: { status, ... } }
      const result = await requestsApi.uploadReceipt(requestId, file)
      const status = result.receiptCheck?.status
      const show = { MATCH: toast.success, MISMATCH: toast.error, UNREADABLE: toast.warning }[status] ?? toast.info
      show(RECEIPT_TEXT[status] ?? 'The receipt was checked.', status ? `Receipt: ${status}` : 'Receipt checked')
      onUploaded?.(result) // the page reloads and shows the result card
    } catch (failure) {
      setError(getErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  const inputId = `receipt-photo-${again ? 'again' : 'first'}`
  return (
    <form onSubmit={upload} className="mt-3 pt-3 border-top" noValidate>
      <label htmlFor={inputId} className="form-label small fw-semibold">
        {again ? 'Send a clearer photo' : 'Have the receipt? Upload it yourself'}
      </label>
      <input
        id={inputId}
        type="file"
        accept={RECEIPT_TYPES.join(',')}
        className={`form-control form-control-sm ${error ? 'is-invalid' : ''}`}
        onChange={choose}
        aria-describedby={`${inputId}-help`}
        disabled={busy}
      />
      {error ? (
        <div id={`${inputId}-help`} className="invalid-feedback">
          {error}
        </div>
      ) : (
        <div id={`${inputId}-help`} className="form-text">
          JPG, PNG or WEBP, at most {MAX_RECEIPT_MB} MB. Litres and amount must be readable.
        </div>
      )}
      {preview && <img src={preview} alt="Preview of the chosen receipt" className={`${styles.receiptImage} mt-2`} />}
      <LoadingButton
        type="submit"
        variant="primary"
        className="btn-sm mt-2"
        loading={busy}
        loadingText="Reading the receipt…"
        disabled={!file}
      >
        <i className="bi bi-upload" aria-hidden="true" /> Check receipt
      </LoadingButton>
    </form>
  )
}

// Vehicle, address and details of the request
export function RequestFacts({ request, detailsText }) {
  return (
    <dl className={styles.facts}>
      <div>
        <dt>Vehicle</dt>
        <dd>
          {request.vehicle.make} {request.vehicle.model} · {request.vehicle.plateNumber}
        </dd>
      </div>
      <div>
        <dt>Details</dt>
        <dd>{detailsText}</dd>
      </div>
      <div>
        <dt>Where</dt>
        <dd dir="auto">{request.address}</dd>
      </div>
      {request.distanceKm !== null && (
        <div>
          <dt>Distance</dt>
          <dd>{request.distanceKm} km</dd>
        </div>
      )}
      <div>
        <dt>Booked</dt>
        <dd>{formatDateTime(request.createdAt)}</dd>
      </div>
      {request.completedAt && (
        <div>
          <dt>Completed</dt>
          <dd>{formatDateTime(request.completedAt)}</dd>
        </div>
      )}
      {request.cancellation && (
        <>
          <div>
            <dt>Cancelled</dt>
            <dd>{formatDateTime(request.cancellation.at)}</dd>
          </div>
          <div>
            <dt>Reason</dt>
            <dd>{request.cancellation.reason}</dd>
          </div>
          {Number(request.cancellation.fee) > 0 && (
            <div>
              <dt>Cancellation fee</dt>
              <dd>{formatPKR(request.cancellation.fee)}</dd>
            </div>
          )}
        </>
      )}
      <div>
        <dt>City</dt>
        <dd>{humanize(request.city)}</dd>
      </div>
    </dl>
  )
}
