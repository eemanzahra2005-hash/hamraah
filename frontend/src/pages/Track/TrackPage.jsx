// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors'
import { requestsApi } from '../../api/requestsApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { StatusTimeline } from '../../components/StatusTimeline/StatusTimeline'
import { STATUS_INFO, isActiveStatus } from '../../config/requestStatus'
import { formatDateTime, formatTime, humanize } from '../../utils/format'
import styles from '../customer/request/Request.module.scss'

const POLL_MS = 15_000 // the endpoint allows 30 calls a minute per visitor

// /track/:shareToken: the page a customer's family opens from the shared
// link. Public (no login), so it uses GET /api/track/:shareToken, which only
// gives the status, the provider's first name and the ETA: never the
// customer's name, phone, address or OTP. It has no socket (no login), so it
// polls every 15 seconds while the trip is running.
export default function TrackPage() {
  const { shareToken } = useParams()
  const [state, setState] = useState({ status: 'loading', trip: null, error: null })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    requestsApi
      .track(shareToken, controller.signal)
      .then((trip) => setState({ status: 'done', trip, error: null }))
      .catch((error) => {
        if (controller.signal.aborted) return
        setState((current) => ({
          // keep showing the last good answer if only one poll failed
          status: current.trip && !error?.response ? 'done' : 'error',
          trip: error?.response ? null : current.trip,
          error: { status: error?.response?.status ?? null, message: getErrorMessage(error) },
        }))
      })
    return () => controller.abort()
  }, [shareToken, tick])

  const running = state.trip && isActiveStatus(state.trip.status)
  useEffect(() => {
    if (!running) return undefined
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') setTick((value) => value + 1)
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [running])

  return (
    <div className="container py-4 py-md-5" style={{ maxWidth: 760 }}>
      {state.status === 'loading' ? (
        <div aria-busy="true">
          <Skeleton height={120} radius="1.25rem" />
          <Skeleton height={220} radius="1rem" className="mt-3" />
        </div>
      ) : state.status === 'error' ? (
        <div className="card">
          <TrackError error={state.error} retry={() => setTick((value) => value + 1)} />
        </div>
      ) : (
        <Trip trip={state.trip} running={running} />
      )}
    </div>
  )
}

function Trip({ trip, running }) {
  const info = STATUS_INFO[trip.status] ?? STATUS_INFO.REQUESTED
  const done = trip.status === 'COMPLETED'
  const cancelled = trip.status === 'CANCELLED'
  const provider = trip.provider

  return (
    <div className="d-flex flex-column gap-3">
      <p className="text-muted-hm small mb-0">
        <i className="bi bi-share me-1" aria-hidden="true" />
        Someone shared their Hamraah trip with you.
      </p>

      <section
        className={`${styles.hero} ${done ? styles.heroDone : ''} ${cancelled ? styles.heroCancelled : ''}`}
        aria-live="polite"
      >
        <div className={styles.heroIcon}>
          <i className={`bi ${info.icon}`} aria-hidden="true" />
        </div>
        <div className={styles.heroText}>
          <h1 className="h3 text-white mb-0">{info.label}</h1>
          <p>
            {trip.service}
            {provider && ` · ${provider.firstName} (${humanize(provider.vehicleType)})`}
          </p>
          {running && <span className={styles.live}>Updates every 15 seconds · {formatTime(trip.updatedAt)}</span>}
        </div>
        {running && trip.etaMinutes !== null && (
          <div className={styles.eta}>
            <strong>{trip.etaMinutes} min</strong>
            <span>{trip.etaMinutes === 0 ? 'Arrived' : 'Estimated arrival'}</span>
          </div>
        )}
      </section>

      {running && (
        <div className={styles.mapPlaceholder} role="note">
          <div>
            <i className="bi bi-map" aria-hidden="true" />
            <strong>Live map tracking comes on Day 9</strong>
            <span className="small">
              {provider?.location
                ? `${provider.firstName} is at ${provider.location.lat.toFixed(4)}, ${provider.location.lng.toFixed(4)}.`
                : 'The provider’s position will appear here once they set off.'}
            </span>
          </div>
        </div>
      )}

      <div className="card p-3">
        <StatusTimeline history={[]} status={trip.status} notes={false} />
      </div>

      {trip.linkExpiresAt && (
        <p className="small text-muted-hm text-center mb-0">
          This link stops working on {formatDateTime(trip.linkExpiresAt)}.
        </p>
      )}
      <p className="small text-center mb-0">
        <Link to="/">What is Hamraah?</Link>
      </p>
    </div>
  )
}

function TrackError({ error, retry }) {
  if (error?.status === 404) {
    return (
      <EmptyState
        icon="bi-link-45deg"
        title="This link is not valid"
        message="Check that the whole link was copied, or ask for it again."
        action={
          <Link to="/" className="btn btn-primary">
            Go to Hamraah
          </Link>
        }
      />
    )
  }
  if (error?.status === 410) {
    return (
      <EmptyState
        icon="bi-flag-fill"
        title="This trip has ended"
        message="Shared links stop working 2 hours after the job is completed or cancelled."
        action={
          <Link to="/" className="btn btn-primary">
            Go to Hamraah
          </Link>
        }
      />
    )
  }
  return (
    <EmptyState
      tone="danger"
      icon="bi-wifi-off"
      title="Could not load the trip"
      message={error?.message}
      action={
        <button type="button" className="btn btn-primary" onClick={retry}>
          Try again
        </button>
      }
    />
  )
}
