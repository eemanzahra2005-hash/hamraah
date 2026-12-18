// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../api/errors'
import { warningLightsApi } from '../../../api/warningLightsApi'
import { EmptyState } from '../../../components/EmptyState/EmptyState'
import { Pagination } from '../../../components/Pagination/Pagination'
import { Skeleton } from '../../../components/Skeleton/Skeleton'
import { lightIcon, SERVICE_LABEL, severityOf } from '../../../config/warningLights'
import { formatDateTime } from '../../../utils/format'
import { SeverityPill } from './ResultPanel'
import styles from './WarningLights.module.scss'

const PAGE_SIZE = 5

// Day 12: my earlier scans (GET /warning-lights/scans), newest first.
// refreshKey grows after every new scan, so the list reloads by itself.
export function ScanHistory({ refreshKey }) {
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ status: 'loading', rows: [], meta: null, error: null })
  const [attempt, setAttempt] = useState(0)

  // A new scan was saved: show page 1, where it is. (Adjusting state while
  // rendering, the React way to "reset on prop change" without an effect.)
  const [seenKey, setSeenKey] = useState(refreshKey)
  if (seenKey !== refreshKey) {
    setSeenKey(refreshKey)
    setPage(1)
  }

  useEffect(() => {
    const controller = new AbortController()
    warningLightsApi
      .history({ page, limit: PAGE_SIZE }, controller.signal)
      .then((data) => setState({ status: 'done', rows: data.data, meta: data.meta, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ status: 'error', rows: [], meta: null, error: getErrorMessage(error) })
      })
    return () => controller.abort()
  }, [page, refreshKey, attempt])

  const goTo = (next) => {
    setState((old) => ({ ...old, status: 'loading' }))
    setPage(next)
  }

  if (state.status === 'loading' && state.rows.length === 0) {
    return Array.from({ length: 3 }, (_, i) => (
      <div key={i} className="d-flex align-items-center gap-3 py-2">
        <Skeleton width={44} height={44} radius={10} />
        <div className="flex-grow-1">
          <Skeleton width="45%" height={14} className="mb-2" />
          <Skeleton width="85%" height={12} />
        </div>
      </div>
    ))
  }
  if (state.status === 'error') {
    return (
      <EmptyState
        compact
        tone="danger"
        icon="bi-wifi-off"
        title="Could not load your scans"
        message={state.error}
        action={
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        }
      />
    )
  }
  if (state.rows.length === 0) {
    return (
      <EmptyState
        compact
        icon="bi-camera"
        title="No scans yet"
        message="Every dashboard photo you scan is listed here with what was found. The photos themselves are not kept."
      />
    )
  }

  return (
    <div aria-busy={state.status === 'loading'}>
      <ul className={styles.historyList}>
        {state.rows.map((scan) => {
          const names = [...new Set(scan.detections.map((d) => d.name))]
          const first = scan.detections.find((d) => d.severity === scan.severity) ?? scan.detections[0]
          return (
            <li key={scan.id}>
              <span
                className={`${styles.lightIcon} ${scan.severity ? styles[severityOf(scan.severity).tone] : styles.success}`}
              >
                <i className={`bi ${first ? lightIcon(first.key) : 'bi-check-circle-fill'}`} aria-hidden="true" />
              </span>
              <div className={styles.historyMain}>
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <span className={styles.historyTitle}>{names.length ? names.join(', ') : 'No warning lights'}</span>
                  {scan.severity && <SeverityPill severity={scan.severity} />}
                </div>
                <div className="small text-muted-hm">
                  {formatDateTime(scan.createdAt)}
                  {scan.suggestedService && <> · suggested: {SERVICE_LABEL[scan.suggestedService]}</>}
                </div>
                {scan.explanation && <p className={styles.historyText}>{scan.explanation}</p>}
              </div>
            </li>
          )
        })}
      </ul>
      <Pagination meta={state.meta} page={page} onPage={goTo} disabled={state.status === 'loading'} noun="scans" />
    </div>
  )
}
