// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../../../../api/errors'
import { requestsApi } from '../../../../api/requestsApi'
import { EmptyState } from '../../../../components/EmptyState/EmptyState'
import { PriceBreakdown } from '../../../../components/PriceBreakdown/PriceBreakdown'
import { Stars } from '../../../../components/RatingInput/RatingInput'
import { Reveal } from '../../../../components/Reveal/Reveal'
import { Skeleton } from '../../../../components/Skeleton/Skeleton'
import { formatPKR, initials } from '../../../../utils/format'
import { PROVIDER_VEHICLE_TYPES } from '../../../../utils/validators'
import { buildQuoteBody, STEP } from '../bookingReducer'
import styles from '../Booking.module.scss'

const vehicleLabel = (type) => PROVIDER_VEHICLE_TYPES.find((option) => option.value === type)?.label ?? type

// Step 5: who can come and what it costs: POST /api/requests/quote.
// The backend ranks up to 5 online providers within 15 km by ROAD ETA
// (OSRM, or a straight-line estimate if OSRM is down) and prices each one
// with the PRICING_STRATEGY. Nothing is saved yet.
// UI animations: the cards lift on hover / tap, a gradient border runs
// around them and their icon bounces (hm-card-hover, _motion.scss).
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export function ProvidersStep({ state, dispatch, vehicle }) {
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)

  // The quote depends on these inputs only. As a string, it can be an effect
  // dependency: a new string = different inputs = ask again.
  const bodyKey = JSON.stringify(buildQuoteBody(state, vehicle))
  // Did the step OPEN with a quote? (coming back from step 6 with the same
  // inputs; any change on steps 1-4 clears the quote in the reducer).
  // A ref, read once: the quote arriving later must not start another quote.
  const openedWithQuote = useRef(Boolean(state.quote))

  useEffect(() => {
    // Keep the quote we have, until "Search again"
    if (openedWithQuote.current && attempt === 0) return undefined
    const controller = new AbortController()
    requestsApi
      .quote(JSON.parse(bodyKey), controller.signal)
      .then((quote) => {
        dispatch({ type: 'SET_QUOTE', quote })
        // Pre-select the best ranked provider (shortest ETA)
        if (quote.providers[0]) dispatch({ type: 'SET_PROVIDER', providerId: quote.providers[0].providerId })
      })
      .catch((failure) => {
        if (failure.name !== 'CanceledError') setError(getErrorMessage(failure))
      })
    // Leaving the step (or new inputs) cancels the call in flight
    return () => controller.abort()
  }, [bodyKey, attempt, dispatch])

  const searchAgain = () => {
    setError(null)
    dispatch({ type: 'SET_QUOTE', quote: null })
    setAttempt((count) => count + 1)
  }

  if (error) {
    return (
      <EmptyState
        compact
        tone="danger"
        icon="bi-exclamation-triangle"
        title="We could not get a price"
        message={error}
        action={
          <div className="d-flex flex-wrap gap-2 justify-content-center">
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => dispatch({ type: 'GO_TO', step: STEP.details })}
            >
              Edit details
            </button>
            <button type="button" className="btn btn-primary" onClick={searchAgain}>
              Try again
            </button>
          </div>
        }
      />
    )
  }

  if (!state.quote) {
    return (
      <div className={styles.providers} aria-busy="true" aria-label="Finding providers near you">
        <p className="small text-muted-hm mb-0">
          <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
          Checking road distance and prices for providers near you…
        </p>
        {[1, 2, 3].map((key) => (
          <div key={key} className={styles.provider}>
            <div className="d-flex align-items-center gap-3">
              <Skeleton circle width={44} height={44} />
              <div className="flex-grow-1">
                <Skeleton width="45%" height={14} className="mb-2" />
                <Skeleton width="70%" height={12} />
              </div>
              <Skeleton width={80} height={24} />
            </div>
          </div>
        ))}
      </div>
    )
  }

  const { providers, radiusKm, message } = state.quote

  if (providers.length === 0) {
    return (
      <EmptyState
        compact
        icon="bi-person-x"
        title="No provider is free nearby"
        message={`${message} We search ${radiusKm} km around you.`}
        action={
          <button type="button" className="btn btn-primary" onClick={searchAgain}>
            <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" /> Search again
          </button>
        }
      />
    )
  }

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <p className="small text-muted-hm mb-0">
          {providers.length} provider{providers.length > 1 ? 's' : ''} within {radiusKm} km, fastest first. Your choice
          gets the job first; if they are busy, the next one is asked.
        </p>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={searchAgain}>
          <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" /> Refresh
        </button>
      </div>
      <Reveal as="fieldset" className={styles.providers} stagger>
        <legend className="visually-hidden">Choose a provider</legend>
        {providers.map((provider, index) => (
          <label key={provider.providerId} className={`hm-card-hover ${styles.provider}`}>
            <input
              type="radio"
              name="provider"
              value={provider.providerId}
              className="visually-hidden"
              checked={state.providerId === provider.providerId}
              onChange={() => dispatch({ type: 'SET_PROVIDER', providerId: provider.providerId })}
            />
            <div className={styles.providerTop}>
              <span className="icon-tile fw-bold" aria-hidden="true">
                {initials(provider.name)}
              </span>
              <div className="min-w-0">
                <span className={styles.providerName}>{provider.name}</span>
                {index === 0 && <span className={styles.recommended}>Fastest</span>}
                <div>
                  {provider.ratingCount > 0 ? (
                    <Stars value={provider.ratingAvg} count={provider.ratingCount} />
                  ) : (
                    <span className="small text-muted-hm">New provider</span>
                  )}
                </div>
              </div>
              <div className={styles.providerPrice}>
                <strong>{formatPKR(provider.price.total)}</strong>
                <span>total</span>
              </div>
            </div>
            <div className={styles.metrics}>
              <span>
                <i className="bi bi-clock" aria-hidden="true" />
                {provider.etaMinutes} min away
              </span>
              <span>
                <i className="bi bi-signpost-2" aria-hidden="true" />
                {provider.distanceKm} km {provider.routeSource === 'osrm' ? 'by road' : '(estimated)'}
              </span>
              <span>
                <i className="bi bi-scooter" aria-hidden="true" />
                {vehicleLabel(provider.vehicleType)}
              </span>
              {(provider.pump ?? provider.partner) && (
                <span>
                  <i className={`bi ${provider.pump ? 'bi-fuel-pump' : 'bi-shop'}`} aria-hidden="true" />
                  {(provider.pump ?? provider.partner).businessName}
                </span>
              )}
            </div>
            <details className={styles.breakdown}>
              <summary>Price breakdown</summary>
              <div>
                <PriceBreakdown breakdown={provider.price.breakdown} total={provider.price.total} />
              </div>
            </details>
          </label>
        ))}
      </Reveal>
    </>
  )
}
