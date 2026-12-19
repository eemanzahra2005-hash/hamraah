// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Suspense, lazy, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { CountdownRing } from '../../components/CountdownRing/CountdownRing'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { Skeleton, SkeletonText } from '../../components/Skeleton/Skeleton'
import { describeDetails } from '../../config/booking'
import { serviceStyle } from '../../config/services'
import { OFFER_SECONDS } from '../../context/ProviderProvider'
import { useCountdown } from '../../hooks/useCountdown'
import { useProvider } from '../../hooks/useProvider'
import { formatDistance, formatPKR } from '../../utils/format'
import styles from './Provider.module.scss'

const TrackingMap = lazy(() => import('../../components/TrackingMap/TrackingMap'))
const AREA_METRES = 300 // the customer's AREA on the map, not the exact car

// Day 10: the incoming job offer, shown over every provider page.
// Mounted once by ProviderShell; it appears when useProvider().offer is set
// (the "offer:new" socket event, or an open offer found on page load).
export function IncomingOfferModal() {
  const { offer, acceptOffer, rejectOffer, expireOffer, location } = useProvider()
  if (!offer) return null
  // key: a NEW offer gets a fresh dialog (new countdown, focus, title flash)
  return (
    <OfferDialog
      key={offer.offerId}
      offer={offer}
      myPosition={location.position}
      onAccept={acceptOffer}
      onReject={rejectOffer}
      onExpire={expireOffer}
    />
  )
}

function OfferDialog({ offer, myPosition, onAccept, onReject, onExpire }) {
  const titleId = useId()
  const textId = useId()
  const acceptRef = useRef(null)
  const left = useCountdown(offer.deadline)
  const details = offer.details // null until GET /requests/offers/mine answers
  const service = offer.service ?? details?.service
  const style = serviceStyle(service?.code)

  // 0 seconds left: tell the context (it closes the offer with a toast)
  const expired = left <= 0
  useEffect(() => {
    if (expired) onExpire(offer.offerId)
  }, [expired, onExpire, offer.offerId])

  // Accessibility + attention: focus "Accept", stop the page behind from
  // scrolling, and flash the TAB TITLE while the provider is in another tab.
  // Escape does NOT close it on purpose: an offer needs a real answer.
  useEffect(() => {
    acceptRef.current?.focus()
    document.body.style.overflow = 'hidden'
    const original = document.title
    let flip = false
    const timer = setInterval(() => {
      if (document.hidden) {
        flip = !flip
        document.title = flip ? '🔔 New job offer!' : original
      } else if (document.title !== original) {
        document.title = original
      }
    }, 1000)
    // Cleanup: the dialog closed (accepted, rejected, expired or replaced)
    return () => {
      clearInterval(timer)
      document.title = original
      document.body.style.overflow = ''
    }
  }, [])

  const busy = offer.busy
  const earning = details?.earning
  const customer = details ? { lat: details.lat, lng: details.lng } : null

  return createPortal(
    <>
      <div className={`modal-backdrop show ${styles.offerBackdrop}`} />
      <div
        className="modal d-block"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
      >
        <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-lg">
          <div className={`modal-content border-0 ${styles.offer}`}>
            <div className={styles.offerHead}>
              <span className={styles.offerIcon} style={{ '--service-colour': style.color }} aria-hidden="true">
                <i className={`bi ${style.icon}`} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-grow-1">
                <span className={styles.offerEyebrow}>New job offer</span>
                <h2 id={titleId} className={styles.offerTitle}>
                  {service?.name ?? 'Job'}
                </h2>
                <p id={textId} className={styles.offerSub}>
                  {details ? (
                    <>
                      {details.customerFirstName} · {details.address}
                      {/* the map's address often already ends with the city */}
                      {details.address?.includes(details.city) ? '' : `, ${details.city}`}
                    </>
                  ) : (
                    'Loading the customer’s area…'
                  )}
                </p>
              </div>
              <CountdownRing left={left} total={OFFER_SECONDS} size={84} />
            </div>

            <div className="modal-body">
              <div className={styles.offerStats}>
                <div>
                  <span>Distance</span>
                  <strong>{formatDistance(offer.distanceKm)}</strong>
                </div>
                <div>
                  <span>ETA</span>
                  <strong>{offer.etaMinutes} min</strong>
                </div>
                <div className={styles.offerEarn}>
                  <span>You earn</span>
                  <strong>{earning ? formatPKR(earning.providerAmount) : '…'}</strong>
                </div>
              </div>

              <div className="row g-3 mt-1">
                <div className="col-md-6">
                  <div className={styles.offerMap}>
                    {customer ? (
                      <Suspense fallback={<Skeleton width="100%" height="100%" radius={0} />}>
                        <TrackingMap
                          customer={customer}
                          provider={myPosition ? { lat: myPosition.lat, lng: myPosition.lng, heading: null } : null}
                          areaRadius={AREA_METRES}
                          customerLabel="Customer’s area"
                          providerLabel="You"
                          label="Map of the customer’s area"
                        />
                      </Suspense>
                    ) : (
                      <Skeleton width="100%" height="100%" radius={0} />
                    )}
                  </div>
                </div>
                <div className="col-md-6">
                  {details ? (
                    <>
                      <dl className={styles.offerFacts}>
                        <div>
                          <dt>Job</dt>
                          <dd>{describeDetails(service?.code, details.details)}</dd>
                        </div>
                        <div>
                          <dt>Vehicle</dt>
                          <dd>
                            {details.vehicle.make} {details.vehicle.model} · {details.vehicle.colour} ·{' '}
                            <span className={styles.plateSmall}>{details.vehicle.plateNumber}</span>
                          </dd>
                        </div>
                      </dl>
                      {earning && <EarningBreakdown earning={earning} />}
                    </>
                  ) : (
                    <SkeletonText lines={6} />
                  )}
                </div>
              </div>
            </div>

            <div className={`modal-footer ${styles.offerFooter}`}>
              <LoadingButton
                variant="outline-secondary"
                className="btn-lg"
                loading={busy === 'reject'}
                loadingText="Rejecting…"
                disabled={Boolean(busy) || expired}
                onClick={() => onReject()}
              >
                <i className="bi bi-x-lg" aria-hidden="true" /> Reject
              </LoadingButton>
              <LoadingButton
                ref={acceptRef}
                variant="primary"
                className={`btn-lg ${styles.acceptButton}`}
                loading={busy === 'accept'}
                loadingText="Accepting…"
                disabled={Boolean(busy) || expired}
                onClick={onAccept}
              >
                <i className="bi bi-check2-circle" aria-hidden="true" /> Accept job
              </LoadingButton>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body,
  )
}

// What the customer pays and what the provider keeps. The numbers come from
// the backend's splitEarning() (the same function that later creates the
// Earning row), so this card and the earnings page always agree.
function EarningBreakdown({ earning }) {
  return (
    <div className={styles.earning}>
      <div className={styles.earningRow}>
        <span>Customer pays (estimate)</span>
        <span>{formatPKR(earning.grossAmount)}</span>
      </div>
      {earning.fuelAmount > 0 && (
        <div className={styles.earningRow}>
          <span>Fuel, paid to the pump</span>
          <span>− {formatPKR(earning.fuelAmount)}</span>
        </div>
      )}
      <div className={styles.earningRow}>
        <span>Hamraah commission ({earning.commissionPercent}%)</span>
        <span>− {formatPKR(earning.commissionAmount)}</span>
      </div>
      <div className={`${styles.earningRow} ${styles.earningTotal}`}>
        <span>You earn</span>
        <span>{formatPKR(earning.providerAmount)}</span>
      </div>
    </div>
  )
}
