// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../api/errors'
import { requestsApi } from '../../../api/requestsApi'
import { LoadingButton } from '../../../components/LoadingButton/LoadingButton'
import { DRIVING_STATUSES } from '../../../config/requestStatus'
import { useToast } from '../../../hooks/useToast'

// Day 9: "Simulate the drive" (for the viva / a demo without a real rider).
// The SERVER moves the assigned provider along the road route every 2
// seconds and sends the same "provider:location" events a real phone would,
// so the map, the ETA and the share page all move exactly as in real life.
// Shown only when GET /requests/:id/demo/simulate says this user may start
// it: admins, or everyone on the request when DEMO_MODE=true in backend/.env.
// Day 10: onRunningChange(true/false) tells the provider's job page when
// the demo drives, so the rider's real GPS pauses meanwhile (two sources of
// positions would make the marker jump between them).
export function DemoSimulation({ requestId, status, demo, onRunningChange }) {
  const toast = useToast()
  const [info, setInfo] = useState(null)
  const [busy, setBusy] = useState('') // 'start' | 'stop'
  const driving = DRIVING_STATUSES.includes(status)

  // Ask again when the status changes (e.g. ACCEPTED -> ON_THE_WAY)
  useEffect(() => {
    if (!driving) return undefined
    const controller = new AbortController()
    requestsApi
      .simulation(requestId, controller.signal)
      .then(setInfo)
      .catch(() => {}) // no demo buttons: the page works without them
    return () => controller.abort()
  }, [requestId, driving, status])

  const mine = info?.requestId === requestId ? info : null
  // The last point of the demo was sent: it has finished by itself
  const finished = demo && demo.step >= demo.steps
  const running = Boolean(driving && mine?.allowed && mine.running && !finished)

  // Hooks run before any early "return null" (rules of hooks)
  useEffect(() => {
    onRunningChange?.(running)
  }, [running, onRunningChange])

  if (!driving || !mine?.allowed) return null

  const start = async () => {
    setBusy('start')
    try {
      const result = await requestsApi.startSimulation(requestId)
      setInfo({ ...mine, running: true, steps: result.steps })
      toast.info(result.message, 'Demo drive started')
    } catch (error) {
      toast.error(getErrorMessage(error), 'Could not start the demo')
    } finally {
      setBusy('')
    }
  }

  const stop = async () => {
    setBusy('stop')
    try {
      const result = await requestsApi.stopSimulation(requestId)
      setInfo({ ...mine, running: false })
      toast.info(result.message, 'Demo drive stopped')
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="border-top pt-3">
      <div className="d-flex align-items-center gap-2 mb-1">
        <i className="bi bi-play-circle-fill text-primary" aria-hidden="true" />
        <strong className="small">Demo simulation</strong>
        {!mine.demoMode && <span className="badge text-bg-secondary">Admin</span>}
      </div>
      <p className="small text-muted-hm mb-2">
        Moves the provider along the road route every {Math.round(mine.intervalMs / 1000)} seconds, so the live map can
        be shown without a real rider.
      </p>
      {running ? (
        <LoadingButton
          variant="outline-danger"
          className="btn-sm w-100"
          loading={busy === 'stop'}
          loadingText="Stopping…"
          onClick={stop}
        >
          <i className="bi bi-stop-fill me-1" aria-hidden="true" /> Stop the demo
        </LoadingButton>
      ) : (
        <LoadingButton
          variant="primary"
          className="btn-sm w-100"
          loading={busy === 'start'}
          loadingText="Starting…"
          onClick={start}
        >
          <i className="bi bi-play-fill me-1" aria-hidden="true" /> Simulate the drive
        </LoadingButton>
      )}
    </div>
  )
}
