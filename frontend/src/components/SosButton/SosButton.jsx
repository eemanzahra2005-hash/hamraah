// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors'
import { sosApi } from '../../api/safetyApi'
import { useGeolocation } from '../../hooks/useGeolocation'
import { useToast } from '../../hooks/useToast'
import { humanize } from '../../utils/format'
import { isInServiceArea } from '../../utils/validators'
import { ConfirmModal } from '../ConfirmModal/ConfirmModal'
import { Modal } from '../Modal/Modal'
import styles from './SosButton.module.scss'

// The SOS button: asks once ("are you sure?"), reads the GPS position, then
// POST /api/sos. The backend saves the alert FIRST, tells the admins live,
// and answers with the emergency numbers and a ready text for each
// emergency contact (sms: and wa.me links). The SMS goes from the
// customer's own phone, so the contact recognises the number.
//
// requestId: the job this SOS is about (the backend uses the active one if empty)
// fallbackLocation: used when GPS is off or outside Islamabad/Rawalpindi
export function SosButton({ requestId, fallbackLocation, variant = 'big', className = '' }) {
  const toast = useToast()
  const { locate } = useGeolocation()
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState(null)

  const close = useCallback(() => setConfirming(false), [])
  const closeResult = useCallback(() => setResult(null), [])

  const send = async () => {
    setSending(true)
    let point = await locate()
    if (!point || !isInServiceArea(point.lat, point.lng)) point = fallbackLocation ?? point
    if (!point) {
      setSending(false)
      toast.error('We could not read your location. Allow location access, or call Rescue 1122 now.', 'SOS not sent')
      return
    }
    try {
      const body = { lat: point.lat, lng: point.lng }
      if (requestId) body.requestId = requestId
      if (message.trim()) body.message = message.trim()
      const answer = await sosApi.send(body)
      setConfirming(false)
      setMessage('')
      setResult(answer)
    } catch (error) {
      toast.error(`${getErrorMessage(error)} Call Rescue 1122 if you are in danger.`, 'SOS not sent')
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <button
        type="button"
        className={`${variant === 'big' ? styles.big : styles.small} ${className}`}
        onClick={() => setConfirming(true)}
      >
        {/* UI animations: two rings, the second half a beat later = a calm,
            continuous pulse (SosButton.module.scss) */}
        <span className={styles.ring} aria-hidden="true" />
        <span className={`${styles.ring} ${styles.ringLate}`} aria-hidden="true" />
        <i className="bi bi-exclamation-octagon-fill" aria-hidden="true" />
        <span>SOS</span>
        {variant === 'big' && <small>Press for emergency help</small>}
      </button>

      <ConfirmModal
        show={confirming}
        title="Send an SOS?"
        message="Hamraah support is alerted at once with your location. Your emergency contacts get a ready message."
        confirmLabel="Send SOS now"
        variant="danger"
        icon="bi-exclamation-octagon-fill"
        loading={sending}
        onConfirm={send}
        onCancel={close}
      >
        <label htmlFor="sos-message" className="form-label">
          What is happening? <span className="text-muted-hm fw-normal">(optional)</span>
        </label>
        <textarea
          id="sos-message"
          className="form-control"
          rows={2}
          maxLength={500}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="e.g. Two men are following my car"
        />
      </ConfirmModal>

      <Modal
        show={Boolean(result)}
        title="SOS sent: help is being alerted"
        icon="bi-shield-check"
        onClose={closeResult}
      >
        {result && <SosResult result={result} />}
      </Modal>
    </>
  )
}

// What to do next, from the backend's answer
function SosResult({ result }) {
  return (
    <div className="d-flex flex-column gap-3">
      <ul className={styles.checks}>
        <li className={result.notified.admins ? styles.ok : ''}>Hamraah support has your location</li>
        {result.notified.partner && <li className={styles.ok}>Your provider&apos;s company was alerted</li>}
      </ul>

      <section>
        <h3 className={styles.heading}>Call for help</h3>
        <div className={styles.numbers}>
          {result.emergencyNumbers.map((help) => (
            <a key={help.number} href={`tel:${help.number}`} className={styles.number}>
              <strong>{help.number}</strong>
              <span>{help.name}</span>
            </a>
          ))}
        </div>
      </section>

      <section>
        <h3 className={styles.heading}>Tell your family</h3>
        {result.contactMessages.length === 0 ? (
          <p className="small text-muted-hm mb-0">
            You have no emergency contacts yet. <Link to="/customer/contacts">Add up to 3</Link> so next time a message
            is ready for them.
          </p>
        ) : (
          <ul className={styles.contacts}>
            {result.contactMessages.map((contact) => (
              <li key={contact.contactId}>
                <div className="min-w-0">
                  <strong>{contact.name}</strong>
                  <span className="text-muted-hm small"> · {humanize(contact.relation)}</span>
                </div>
                <div className="d-flex gap-1">
                  <a className="btn btn-sm btn-outline-primary" href={contact.smsUrl}>
                    <i className="bi bi-chat-text" aria-hidden="true" /> SMS
                  </a>
                  <a className="btn btn-sm btn-success" href={contact.whatsappUrl} target="_blank" rel="noreferrer">
                    <i className="bi bi-whatsapp" aria-hidden="true" /> WhatsApp
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <a className="btn btn-outline-secondary" href={result.mapsUrl} target="_blank" rel="noreferrer">
        <i className="bi bi-geo-alt" aria-hidden="true" /> See the location we sent
      </a>
    </div>
  )
}
