// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { weatherApi } from '../../api/safetyApi'
import { Skeleton } from '../Skeleton/Skeleton'
import styles from './WeatherAlerts.module.scss'

const TYPE_ICON = {
  FOG: 'bi-cloud-fog2-fill',
  RAIN: 'bi-cloud-rain-heavy-fill',
  WIND: 'bi-wind',
  SMOG: 'bi-cloud-haze2-fill',
}

// AlertLevel -> Bootstrap colour. WARNING is our yellow (never orange).
const LEVEL_TONE = { DANGER: 'danger', WARNING: 'warning', INFO: 'info' }

// Fog, smog, rain and wind warnings for one point, from the backend's
// GET /api/weather/alerts (Open-Meteo data, cached 15 minutes per point).
// Shown on the dashboard (customer's location) and on the booking map.
export function WeatherAlerts({ point, placeLabel = 'your location', compact = false }) {
  const [state, setState] = useState({ status: 'loading', alerts: [], source: null })

  // Round to ~100 m, so dragging the map pin a little does not fire a new call
  const lat = point ? Number(point.lat.toFixed(3)) : null
  const lng = point ? Number(point.lng.toFixed(3)) : null

  useEffect(() => {
    if (lat === null || lng === null) return undefined
    // AbortController: if the point changes before the answer arrives, the
    // old request is cancelled, so an old answer can never overwrite a new one
    const controller = new AbortController()
    weatherApi
      .alerts({ lat, lng }, controller.signal)
      .then((data) => setState({ status: 'done', alerts: data.alerts, source: data.source }))
      .catch((error) => {
        if (error.name !== 'CanceledError') setState({ status: 'error', alerts: [], source: null })
      })
    return () => controller.abort()
  }, [lat, lng])

  if (lat === null) return null

  if (state.status === 'loading') {
    return (
      <div className={`${styles.banner} ${styles.neutral}`} aria-busy="true">
        <Skeleton circle width={36} height={36} />
        <div className="flex-grow-1">
          <Skeleton width="45%" height={14} className="mb-2" />
          <Skeleton width="75%" height={12} />
        </div>
      </div>
    )
  }

  if (state.status === 'error' || state.source === 'unavailable') {
    if (compact) return null
    return (
      <div className={`${styles.banner} ${styles.neutral}`}>
        <i className={`bi bi-cloud-slash ${styles.icon}`} aria-hidden="true" />
        <p className={styles.text}>Weather warnings are not available right now. Drive carefully.</p>
      </div>
    )
  }

  if (state.alerts.length === 0) {
    return (
      <div className={`${styles.banner} ${styles.clear}`} role="status">
        <i className={`bi bi-brightness-high-fill ${styles.icon}`} aria-hidden="true" />
        <p className={styles.text}>
          <strong>Clear roads ahead.</strong> No fog, smog or rain warnings near {placeLabel}.
        </p>
      </div>
    )
  }

  const shown = compact ? state.alerts.slice(0, 1) : state.alerts.slice(0, 3)
  return (
    <div className={styles.list} role="alert">
      {shown.map((alert) => (
        <div key={`${alert.type}-${alert.level}`} className={`${styles.banner} ${styles[LEVEL_TONE[alert.level]]}`}>
          <i
            className={`bi ${TYPE_ICON[alert.type] ?? 'bi-exclamation-triangle-fill'} ${styles.icon}`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className={styles.text}>
              <span className={styles.level}>{alert.level}</span> {alert.message}
              {alert.expectedAt && (
                <span className={styles.when}> Expected around {alert.expectedAt.slice(11, 16)}.</span>
              )}
            </p>
            {/* Roman Urdu, from the backend (messageUrdu) */}
            <p className={styles.urdu} lang="ur-Latn">
              {alert.messageUrdu}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}
