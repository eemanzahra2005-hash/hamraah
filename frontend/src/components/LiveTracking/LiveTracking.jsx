// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { formatDistance, initials, timeAgo } from '../../utils/format'
import { PROVIDER_VEHICLE_TYPES } from '../../utils/validators'
import { Skeleton, SkeletonText } from '../Skeleton/Skeleton'
import styles from './LiveTracking.module.scss'

// Leaflet (~150 kB) is only downloaded when a live map is really shown
const TrackingMap = lazy(() => import('../TrackingMap/TrackingMap'))

// The badge on the map: is the data live?
const CONNECTION = {
  live: { text: 'Live', className: 'live' },
  connecting: { text: 'Connecting…', className: 'waiting' },
  reconnecting: { text: 'Reconnecting…', className: 'waiting' },
  offline: { text: 'Offline: updating every 10 s', className: 'offline' },
}

// A clock that ticks every few seconds, so "updated 12 s ago" stays true
function useNow(everyMs) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(timer)
  }, [everyMs])
  return now
}

// Day 10: the same section on the PROVIDER's job page speaks to the rider
// ("You are nearby"), so the sentences come from this table
const TEXTS = {
  CUSTOMER: {
    nearbyTitle: (name) => `${name} is nearby`,
    nearbyText: 'Less than 300 m away. Get ready.',
    arriveLabel: 'Arrives in',
    arrived: (name) => `${name} is at the car.`,
    working: (name) => `${name} is working on the car.`,
    waiting: 'Waiting for the provider’s location…',
    firstPoint: (name) => `Waiting for ${name}’s first location…`,
  },
  PROVIDER: {
    nearbyTitle: () => 'You are nearby',
    nearbyText: 'Less than 300 m to the customer’s car.',
    arriveLabel: 'You arrive in',
    arrived: () => 'You are at the customer’s car.',
    working: () => 'You are working on the car.',
    waiting: 'Waiting for your GPS location…',
    firstPoint: () => 'Waiting for your first GPS point…',
  },
}

function freshness(at, now) {
  const seconds = Math.max(0, Math.round((now - new Date(at).getTime()) / 1000))
  if (seconds < 10) return 'just now'
  if (seconds < 60) return `${seconds} s ago`
  return timeAgo(at, now)
}

// Day 9: the live tracking section: the map on the left (full height on
// phones) and a side panel with the ETA, the distance left, the "nearby"
// banner and the provider. Used by the customer's request page AND the
// public share page, both fed by the useRequestTracking() hook.
//
//   tracking      what useRequestTracking() returns
//   status        the request status
//   providerName  the full name (customer) or the first name (share page)
//   customer      { lat, lng } to show before the route has loaded
//   children      extra panel content (e.g. the demo simulation buttons)
//   viewer        'CUSTOMER' (default) or 'PROVIDER' (Day 10: the rider)
export function LiveTracking({ tracking, status, providerName, vehicleType, customer, children, viewer = 'CUSTOMER' }) {
  const now = useNow(5_000)
  const text = TEXTS[viewer] ?? TEXTS.CUSTOMER
  const name = providerName || 'Your provider'
  const vehicle = PROVIDER_VEHICLE_TYPES.find((option) => option.value === vehicleType)?.label
  const customerAt = useMemo(
    () => tracking.customer ?? (customer ? { lat: customer.lat, lng: customer.lng } : null),
    [tracking.customer, customer],
  )
  // 409 "has not shared a location yet": the map waits for the first point
  const noLocationYet = !tracking.provider && tracking.error?.status === 409
  const failed = !tracking.provider && tracking.error && !noLocationYet
  const connection = CONNECTION[tracking.connection] ?? CONNECTION.offline

  return (
    <section className={styles.tracking} aria-label="Live tracking" aria-busy={tracking.loading}>
      <div className={styles.mapArea}>
        <div className={styles.fill}>
          {tracking.loading ? (
            <Skeleton width="100%" height="100%" radius={0} />
          ) : customerAt || tracking.provider ? (
            <Suspense fallback={<Skeleton width="100%" height="100%" radius={0} />}>
              <TrackingMap
                customer={customerAt}
                provider={tracking.provider}
                path={tracking.driving ? tracking.path : []}
                pathIndex={tracking.pathIndex}
                straight={tracking.source === 'haversine'}
                vehicleType={vehicleType}
                providerLabel={vehicle ? `${name} (${vehicle})` : name}
                customerLabel="Customer's car"
              />
            </Suspense>
          ) : (
            <div className={styles.empty}>
              <i className="bi bi-geo-alt" aria-hidden="true" />
              <span>{failed ? 'The map could not be loaded. Retrying…' : text.waiting}</span>
            </div>
          )}
        </div>

        <span className={`${styles.connection} ${styles[connection.className]}`} role="status">
          {connection.text}
        </span>
        {noLocationYet && (customerAt || tracking.provider) && (
          <span className={styles.mapNote}>{text.firstPoint(name)}</span>
        )}
      </div>

      <div className={styles.panel}>
        {tracking.loading ? (
          <SkeletonText lines={5} />
        ) : (
          <>
            {tracking.driving && tracking.nearby && (
              <div className={styles.nearby} role="status">
                <i className="bi bi-geo-alt-fill" aria-hidden="true" />
                <div>
                  <strong>{text.nearbyTitle(name)}</strong>
                  <span>{text.nearbyText}</span>
                </div>
              </div>
            )}

            <Eta tracking={tracking} status={status} name={name} text={text} />

            <div className={styles.person}>
              <span className={styles.avatar} aria-hidden="true">
                {initials(name)}
              </span>
              <div className="min-w-0">
                <div className="fw-bold text-truncate">{name}</div>
                <div className="small text-muted-hm">
                  {vehicle ?? 'On the way'}
                  {tracking.provider?.at && ` · updated ${freshness(tracking.provider.at, now)}`}
                </div>
              </div>
            </div>

            {tracking.demo && (
              <p className="small text-muted-hm mb-0">
                <i className="bi bi-play-circle me-1" aria-hidden="true" />
                Demo drive: point {tracking.demo.step} of {tracking.demo.steps}
              </p>
            )}
            {children}
          </>
        )}
      </div>
    </section>
  )
}

// The big number: minutes left, the distance and how much of the route
// is done; at ARRIVED / IN_PROGRESS there is nothing left to drive
function Eta({ tracking, status, name, text }) {
  if (status === 'ARRIVED' || status === 'IN_PROGRESS') {
    return (
      <div className={styles.eta}>
        <span className={styles.etaLabel}>{status === 'ARRIVED' ? 'Arrived' : 'Job in progress'}</span>
        <strong>
          <i className={`bi ${status === 'ARRIVED' ? 'bi-flag-fill' : 'bi-tools'}`} aria-hidden="true" />
        </strong>
        <span className={styles.etaSub}>{status === 'ARRIVED' ? text.arrived(name) : text.working(name)}</span>
      </div>
    )
  }

  const { etaMinutes, distanceKm, routeDistanceKm } = tracking
  const known = etaMinutes !== null && distanceKm !== null
  const progress =
    known && routeDistanceKm > 0 ? Math.round(Math.min(1, Math.max(0, 1 - distanceKm / routeDistanceKm)) * 100) : null

  return (
    <div className={styles.eta} aria-live="polite">
      <span className={styles.etaLabel}>{text.arriveLabel}</span>
      <strong>{!known ? '—' : etaMinutes === 0 ? 'Now' : `${etaMinutes} min`}</strong>
      <span className={styles.etaSub}>
        {known ? `${formatDistance(distanceKm)} away by road` : 'Working out the route…'}
      </span>
      {progress !== null && (
        <div
          className={`progress ${styles.progress}`}
          role="progressbar"
          aria-label="Route done"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="progress-bar" style={{ width: `${progress}%` }} />
        </div>
      )}
      {tracking.source === 'haversine' && (
        <span className={styles.etaNote}>
          <i className="bi bi-info-circle me-1" aria-hidden="true" />
          Road route unavailable: a straight-line estimate.
        </span>
      )}
    </div>
  )
}
