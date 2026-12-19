// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors'
import { requestsApi } from '../../api/requestsApi'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { LiveTracking } from '../../components/LiveTracking/LiveTracking'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { StatusTimeline } from '../../components/StatusTimeline/StatusTimeline'
import { DRIVING_STATUSES, STATUS_INFO, TRACKING_STATUSES, isActiveStatus } from '../../config/requestStatus'
import { useRequestTracking } from '../../hooks/useRequestTracking'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useToast } from '../../hooks/useToast'
import { formatDateTime, formatTime } from '../../utils/format'
import { PROVIDER_VEHICLE_TYPES } from '../../utils/validators'
import styles from '../customer/request/Request.module.scss'
import page from './Track.module.scss'

const POLL_MS = 15_000 // the endpoint allows 30 calls a minute per visitor

// /track/:shareToken: the page a customer's family opens from the shared
// link. Public (no login), so it uses GET /api/track/:shareToken, which only
// gives the status, the provider's first name and the ETA: never the
// customer's name, phone, address or OTP.
// Day 9: a READ-ONLY LIVE MAP. useRequestTracking() opens a GUEST socket
// (auth: { shareToken }) that may only join this trip's "track" room, and
// loads the route from GET /api/track/:shareToken/route. While that socket
// is down, the page polls every 15 s instead.
export default function TrackPage() {
  const { shareToken } = useParams()
  const toast = useToast()
  useDocumentTitle('Live trip')
  const [state, setState] = useState({ status: 'loading', trip: null, error: null })
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((value) => value + 1), [])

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

  const trip = state.trip
  const status = trip?.status
  const running = Boolean(trip) && isActiveStatus(status)

  // Live map + guest socket. A "request:status" event reloads the trip at
  // once (the new status, the provider who accepted...)
  const live = useRequestTracking({ shareToken, status, onStatus: reload })

  // Polling fallback: only while the live socket is not connected
  useEffect(() => {
    if (!running || live.connection === 'live') return undefined
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') reload()
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [running, live.connection, reload])

  // A toast on every status change (socket or polling)
  const lastStatus = useRef(null)
  useEffect(() => {
    if (!status) return
    const before = lastStatus.current
    lastStatus.current = status
    if (!before || before === status) return
    const step = STATUS_INFO[status] ?? STATUS_INFO.REQUESTED
    const show = status === 'COMPLETED' ? toast.success : status === 'CANCELLED' ? toast.warning : toast.info
    show(step.text, step.label)
  }, [status, toast])

  return (
    <div className={`container ${page.page}`}>
      {state.status === 'loading' ? (
        <div aria-busy="true">
          <Skeleton height={120} radius="1.25rem" />
          <Skeleton height={420} radius="1.25rem" className="mt-3" />
        </div>
      ) : state.status === 'error' ? (
        <div className="card">
          <TrackError error={state.error} retry={reload} />
        </div>
      ) : (
        <Trip trip={trip} running={running} live={live} />
      )}
    </div>
  )
}

function Trip({ trip, running, live }) {
  const info = STATUS_INFO[trip.status] ?? STATUS_INFO.REQUESTED
  const done = trip.status === 'COMPLETED'
  const cancelled = trip.status === 'CANCELLED'
  const provider = trip.provider
  const vehicle = PROVIDER_VEHICLE_TYPES.find((option) => option.value === provider?.vehicleType)?.label
  const showMap = provider && TRACKING_STATUSES.includes(trip.status)
  // The live ETA first; the one from GET /track when the map has not loaded
  const etaMinutes = live.etaMinutes ?? trip.etaMinutes
  const showEta = running && DRIVING_STATUSES.includes(trip.status) && etaMinutes !== null

  return (
    <div className="d-flex flex-column gap-3">
      <p className="text-muted-hm small mb-0">
        <i className="bi bi-share me-1" aria-hidden="true" />
        Someone shared their Hamraah trip with you. This page only shows the trip: no names, phone numbers or prices.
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
            {provider && ` · ${provider.firstName}${vehicle ? ` (${vehicle})` : ''}`}
          </p>
          {running && (
            <span className={`${styles.live} ${live.connection === 'live' ? '' : styles.offline}`}>
              {live.connection === 'live'
                ? 'Live updates on'
                : `Updates every 15 seconds · last ${formatTime(trip.updatedAt)}`}
            </span>
          )}
        </div>
        {showEta && (
          <div className={styles.eta}>
            <strong>{etaMinutes === 0 ? 'Now' : `${etaMinutes} min`}</strong>
            <span>Estimated arrival</span>
          </div>
        )}
      </section>

      {showMap && (
        <LiveTracking
          tracking={live}
          status={trip.status}
          providerName={provider.firstName}
          vehicleType={provider.vehicleType}
        />
      )}

      {running && !provider && (
        <div className="card p-3 small text-muted-hm">
          <span>
            <span className="spinner-grow spinner-grow-sm text-primary me-2" aria-hidden="true" />
            Hamraah is finding the nearest provider. The live map appears as soon as one accepts.
          </span>
        </div>
      )}

      {(done || cancelled) && <TripEnded trip={trip} />}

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

// Day 9: the friendly end of the trip (no map any more)
function TripEnded({ trip }) {
  const done = trip.status === 'COMPLETED'
  return (
    <div className="card">
      <EmptyState
        tone="primary"
        icon={done ? 'bi-flag-fill' : 'bi-x-circle'}
        title="Trip ended"
        message={
          done
            ? `Help arrived and the job was completed${trip.completedAt ? ` at ${formatTime(trip.completedAt)}` : ''}. Thank you for looking out for them.`
            : `This request was cancelled${trip.cancelledAt ? ` at ${formatTime(trip.cancelledAt)}` : ''}. Nobody is on the way any more.`
        }
        action={
          <Link to="/" className="btn btn-outline-primary">
            About Hamraah
          </Link>
        }
      />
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
        title="Trip ended"
        message="This trip is over. Shared links stop working 2 hours after the job is completed or cancelled."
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
