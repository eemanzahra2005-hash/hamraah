// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../../../api/errors'
import { requestsApi } from '../../../api/requestsApi'
import { ConfirmModal } from '../../../components/ConfirmModal/ConfirmModal'
import { LoadingButton } from '../../../components/LoadingButton/LoadingButton'
import { MAX_RECEIPT_MB, RECEIPT_TEXT, RECEIPT_TYPES, checkReceiptFile } from '../../../config/receipt'
import { useToast } from '../../../hooks/useToast'
import { formatPKR } from '../../../utils/format'
import { JOB_STEPS, NEXT_ACTION } from './jobSteps'
import styles from '../Provider.module.scss'

const round2 = (value) => Math.round(value * 100) / 100

// The step bar: done steps are ticked, the current one is highlighted.
// After COMPLETED the last tick turns green when the job is fully paid.
export function JobSteps({ status, paid }) {
  const current = JOB_STEPS.findIndex((step) => step.status === status)
  if (current === -1) return null // CANCELLED: no bar
  return (
    <ol className={styles.jobSteps} aria-label="Job progress">
      {JOB_STEPS.map((step, index) => {
        const done = index < current || (status === 'COMPLETED' && paid)
        const state = done ? styles.jobStepDone : index === current ? styles.jobStepCurrent : ''
        return (
          <li key={step.status} className={state} aria-current={index === current ? 'step' : undefined}>
            <span className={styles.jobStepDot} aria-hidden="true">
              {done ? <i className="bi bi-check-lg" aria-hidden="true" /> : index + 1}
            </span>
            <span className={styles.jobStepLabel}>{step.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

// Day 10: the ONE thing the rider does next, as a big button.
//   ACCEPTED    "On my way"        PATCH /requests/:id/status { ON_THE_WAY }
//   ON_THE_WAY  "I have arrived"   PATCH ... { ARRIVED }
//   ARRIVED     the OTP form       POST /requests/:id/verify-otp, then { IN_PROGRESS }
//   IN_PROGRESS "Complete the job" PATCH ... { COMPLETED, litresDelivered? }
// onChanged(request) gets the request the server sent back; onFailed()
// reloads the page (the customer may have cancelled meanwhile).
export function JobActions({ request, fuelDue, onChanged, onFailed, onReceipt }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [completing, setCompleting] = useState(false)
  // useCallback: ConfirmModal re-runs its focus effect when onCancel changes;
  // a new function on every render (GPS ticks re-render the page) would
  // move the focus away from the litres box while the rider types
  const closeComplete = useCallback(() => setCompleting(false), [])
  const { status, otp } = request
  const next = NEXT_ACTION[status]

  const move = async (body, success) => {
    setBusy(true)
    try {
      const updated = await requestsApi.updateStatus(request.id, body)
      onChanged(updated)
      success?.(updated)
      return updated
    } catch (error) {
      // e.g. 409 "The customer has not paid for the fuel yet..." or
      // 409 "The customer cancelled this job"
      toast.error(getErrorMessage(error), 'Could not update the job')
      onFailed()
      return null
    } finally {
      setBusy(false)
    }
  }

  if (next) {
    return (
      <div className={styles.nextStep}>
        {fuelDue && (
          <div className="alert alert-warning small mb-0" role="status">
            <i className="bi bi-hourglass-split me-1" aria-hidden="true" />
            The customer has not paid for the fuel yet ({formatPKR(fuelDue)}). Wait at the pump until they pay or choose
            cash on delivery.
          </div>
        )}
        <LoadingButton
          variant="primary"
          className={`btn-lg w-100 ${styles.bigAction}`}
          loading={busy}
          loadingText="Updating…"
          onClick={() => move({ status: next.status }, () => toast.success(next.toast, next.label))}
        >
          <i className={`bi ${next.icon} me-2`} aria-hidden="true" />
          {next.label}
        </LoadingButton>
      </div>
    )
  }

  if (status === 'ARRIVED') {
    if (otp?.verified) {
      return (
        <div className={styles.nextStep}>
          <p className="small text-success fw-semibold mb-0">
            <i className="bi bi-patch-check-fill me-1" aria-hidden="true" /> OTP verified.
          </p>
          <LoadingButton
            variant="primary"
            className={`btn-lg w-100 ${styles.bigAction}`}
            loading={busy}
            loadingText="Starting…"
            onClick={() =>
              move({ status: 'IN_PROGRESS' }, () => toast.success('Good luck with the job.', 'Work started'))
            }
          >
            <i className="bi bi-play-fill me-2" aria-hidden="true" /> Start the work
          </LoadingButton>
        </div>
      )
    }
    if (otp?.locked) {
      return (
        <div className="alert alert-danger mb-0" role="alert">
          <i className="bi bi-lock-fill me-1" aria-hidden="true" />
          The OTP is locked after 5 wrong tries. Do not start the work: the customer can cancel without a fee, or call
          Hamraah support.
        </div>
      )
    }
    return (
      <OtpForm
        requestId={request.id}
        attemptsLeft={otp?.attemptsLeft}
        onVerified={() =>
          move({ status: 'IN_PROGRESS' }, () => toast.success('OTP verified. Work started.', 'Started'))
        }
        onLocked={onFailed}
      />
    )
  }

  if (status === 'IN_PROGRESS') {
    return (
      <div className={styles.nextStep}>
        <LoadingButton
          variant="success"
          className={`btn-lg w-100 ${styles.bigAction}`}
          onClick={() => setCompleting(true)}
        >
          <i className="bi bi-check-circle-fill me-2" aria-hidden="true" /> Complete the job
        </LoadingButton>
        {completing && (
          <CompleteModal
            request={request}
            onCancel={closeComplete}
            onComplete={async ({ litres, photo }) => {
              const body = { status: 'COMPLETED' }
              if (litres !== null) body.litresDelivered = litres
              const updated = await move(body, (done) =>
                toast.success(`Final price ${formatPKR(done.finalPrice)}. Now collect the payment.`, 'Job completed'),
              )
              setCompleting(false)
              // The receipt can only be sent once the job is COMPLETED
              if (updated && photo) await sendReceipt(request.id, photo, toast, onReceipt)
            }}
          />
        )}
      </div>
    )
  }

  return null
}

// After "Complete": the optional receipt photo, read by OCR on the server
async function sendReceipt(requestId, photo, toast, onReceipt) {
  try {
    const result = await requestsApi.uploadReceipt(requestId, photo)
    const status = result.receiptCheck?.status
    const show = { MATCH: toast.success, MISMATCH: toast.error, UNREADABLE: toast.warning }[status] ?? toast.info
    show(RECEIPT_TEXT[status] ?? 'The receipt was checked.', status ? `Receipt: ${status}` : 'Receipt checked')
  } catch (error) {
    toast.warning(`${getErrorMessage(error)} You can send it again from the receipt card.`, 'Receipt not sent')
  } finally {
    onReceipt?.()
  }
}

// The 4-digit code the customer reads out (only the customer's app shows it)
function OtpForm({ requestId, attemptsLeft, onVerified, onLocked }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const submit = async (event) => {
    event.preventDefault()
    // Same rule as the backend's VerifyOtpDto: exactly 4 digits
    if (!/^\d{4}$/.test(code)) {
      setError('Enter the 4 digits the customer reads out to you.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await requestsApi.verifyOtp(requestId, code)
      setBusy(false)
      onVerified()
    } catch (failure) {
      setBusy(false)
      const statusCode = failure?.response?.status
      setError(getErrorMessage(failure)) // "Wrong OTP. 3 tries left."
      setCode('')
      inputRef.current?.focus()
      if (statusCode === 423) onLocked() // locked: the page shows the locked state
    }
  }

  return (
    <form className={styles.otpForm} onSubmit={submit} noValidate>
      <label htmlFor="job-otp" className="form-label fw-semibold">
        Customer&apos;s OTP
      </label>
      <div className="d-flex flex-wrap gap-2">
        <input
          ref={inputRef}
          id="job-otp"
          className={`form-control form-control-lg ${styles.otpInput} ${error ? 'is-invalid' : ''}`}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={4}
          placeholder="••••"
          value={code}
          onChange={(event) => {
            setCode(event.target.value.replace(/\D/g, '').slice(0, 4))
            setError('')
          }}
          aria-describedby="job-otp-help"
          aria-invalid={Boolean(error)}
          disabled={busy}
        />
        <LoadingButton
          type="submit"
          variant="primary"
          className={`btn-lg flex-grow-1 ${styles.bigAction}`}
          loading={busy}
          loadingText="Checking…"
          disabled={code.length !== 4}
        >
          <i className="bi bi-shield-check me-2" aria-hidden="true" /> Verify &amp; start
        </LoadingButton>
      </div>
      {error ? (
        <div id="job-otp-help" className="invalid-feedback d-block" role="alert">
          {error}
        </div>
      ) : (
        <div id="job-otp-help" className="form-text">
          It proves you are at the right car. {attemptsLeft ?? 5} tries left; 5 wrong tries lock it.
        </div>
      )}
    </form>
  )
}

// "Complete the job": fuel jobs say how many litres went into the tank
// (the server re-prices at the same price per litre) and may add the
// pump receipt photo, which the server reads with OCR after completing.
function CompleteModal({ request, onCancel, onComplete }) {
  const isFuel = request.service.code === 'FUEL'
  const ordered = Number(request.details?.litres ?? 0)
  const [litres, setLitres] = useState(isFuel ? String(ordered) : '')
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState(null)
  const [photoError, setPhotoError] = useState('')
  const [saving, setSaving] = useState(false)

  // Free the preview's object URL when it changes or the modal closes
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )

  // Same checks as UpdateRequestStatusDto: 0.5 L up to the litres ordered,
  // at most 2 decimals
  const amount = Number(litres)
  let litresError = ''
  if (isFuel) {
    if (litres.trim() === '' || !Number.isFinite(amount)) litresError = 'Enter the litres you put in the tank.'
    else if (amount < 0.5) litresError = 'At least 0.5 L.'
    else if (amount > ordered) litresError = `At most the ${ordered} L ordered.`
    // checked on the text: 1.1 * 100 is 110.00000000000001 in floating point
    else if (!/^\d+(\.\d{1,2})?$/.test(litres.trim())) litresError = 'At most 2 decimals (e.g. 2.75).'
  }

  // Preview of the new price: the same sum the server does (fuel line only)
  const fuelLine = request.priceBreakdown?.find((line) => line.code === 'FUEL' && line.unitPrice !== undefined)
  const newTotal =
    isFuel && fuelLine && !litresError
      ? round2(Number(request.priceEstimate) - Number(fuelLine.amount) + round2(amount * Number(fuelLine.unitPrice)))
      : Number(request.priceEstimate)

  const choose = (event) => {
    const picked = event.target.files?.[0] ?? null
    const problem = checkReceiptFile(picked)
    if (problem) event.target.value = ''
    setPhotoError(problem)
    setPhoto(problem ? null : picked)
    setPreview(problem || !picked ? null : URL.createObjectURL(picked))
  }

  const confirm = async () => {
    setSaving(true)
    await onComplete({ litres: isFuel ? amount : null, photo })
    setSaving(false)
  }

  return (
    <ConfirmModal
      show
      title="Complete this job?"
      icon="bi-check-circle-fill"
      variant="success"
      message={
        isFuel
          ? 'Check the litres you delivered. The final price uses the same price per litre as the quote.'
          : 'The customer is told the job is done and the final price is fixed.'
      }
      confirmLabel={`Complete · ${formatPKR(newTotal)}`}
      cancelLabel="Not yet"
      loading={saving}
      confirmDisabled={Boolean(litresError)}
      onConfirm={confirm}
      onCancel={onCancel}
    >
      {isFuel && (
        <div className="mb-3">
          <label htmlFor="litres-delivered" className="form-label">
            Litres delivered
          </label>
          <div className="input-group">
            <input
              id="litres-delivered"
              type="number"
              inputMode="decimal"
              min={0.5}
              max={ordered}
              step={0.5}
              className={`form-control ${litresError ? 'is-invalid' : ''}`}
              value={litres}
              onChange={(event) => setLitres(event.target.value)}
              aria-describedby="litres-help"
              aria-invalid={Boolean(litresError)}
            />
            <span className="input-group-text">L</span>
          </div>
          <div id="litres-help" className={litresError ? 'invalid-feedback d-block' : 'form-text'}>
            {litresError || `Ordered: ${ordered} L. New total: ${formatPKR(newTotal)}.`}
          </div>
        </div>
      )}

      {isFuel && (
        <div>
          <label htmlFor="complete-receipt" className="form-label">
            Pump receipt photo <span className="text-muted-hm">(optional)</span>
          </label>
          <input
            id="complete-receipt"
            type="file"
            accept={RECEIPT_TYPES.join(',')}
            capture="environment"
            className={`form-control ${photoError ? 'is-invalid' : ''}`}
            onChange={choose}
            aria-describedby="complete-receipt-help"
          />
          <div id="complete-receipt-help" className={photoError ? 'invalid-feedback d-block' : 'form-text'}>
            {photoError ||
              `JPG, PNG or WEBP, at most ${MAX_RECEIPT_MB} MB. OCR reads the litres and the amount after you complete.`}
          </div>
          {preview && <img src={preview} alt="Preview of the receipt" className={`${styles.receiptPreview} mt-2`} />}
        </div>
      )}
    </ConfirmModal>
  )
}
