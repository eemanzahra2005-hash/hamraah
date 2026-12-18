// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../api/errors'
import { providerApi } from '../api/providerApi'
import { requestsApi } from '../api/requestsApi'

export const SEND_EVERY_MS = 5_000 // the spec: at most one position every 5 s
const SAME_SPOT_RESEND_MS = 30_000 // standing still: repeat it only every 30 s

// 6 decimals = about 10 cm; more digits are noise from the GPS chip
const round6 = (value) => Math.round(value * 1e6) / 1e6

// Day 10: sends the provider's GPS position to the backend, THROTTLED.
// watchPosition can fire many times a second; we send at most one position
// every 5 seconds (the newest one), which is plenty for a map and keeps the
// API, the database and the phone's data plan calm.
//
//   const sync = useLocationSync({ position, enabled: isOnline, jobId })
//   sync = { lastSentAt, error, sending }
//
// Where it goes:
// - jobId set (a job is running): PATCH /requests/:id/location, which also
//   works out the distance + ETA left and moves the customer's live map
// - no job: PATCH /providers/me/location, so the dispatcher knows who is near
//
// Throttle with a "trailing" send: a position that arrives too early is not
// thrown away; a timer sends the newest one as soon as 5 s have passed.
export function useLocationSync({ position, enabled, jobId }) {
  const [sync, setSync] = useState({ lastSentAt: null, error: null })
  const latest = useRef(position) // the newest position, read by the timer
  const lastSent = useRef({ at: 0, lat: null, lng: null })
  const timer = useRef(null)
  const inFlight = useRef(false)

  useEffect(() => {
    latest.current = position
  })

  const send = useCallback(async () => {
    const point = latest.current
    if (!point || inFlight.current) return
    const lat = round6(point.lat)
    const lng = round6(point.lng)
    inFlight.current = true
    lastSent.current = { at: Date.now(), lat, lng }
    try {
      if (jobId) {
        await requestsApi.sendLocation(
          jobId,
          point.heading === null ? { lat, lng } : { lat, lng, heading: point.heading },
        )
      } else {
        await providerApi.updateLocation({ lat, lng })
      }
      setSync({ lastSentAt: Date.now(), error: null })
    } catch (error) {
      // e.g. 400 "outside Islamabad/Rawalpindi": shown on the dashboard, and
      // tried again with the next position (still at most every 5 s)
      setSync((current) => ({ ...current, error: getErrorMessage(error), status: error?.response?.status ?? null }))
    } finally {
      inFlight.current = false
    }
  }, [jobId])

  // A new job (or no job any more) = a new destination: forget the last
  // send, so the effect below sends at once. Going offline, a new job or
  // leaving the portal also clears a waiting timer (the cleanup).
  // Viva: this effect is written BEFORE the next one on purpose: React runs
  // effects in order, so the reset happens first and the send comes after.
  useEffect(() => {
    lastSent.current = { at: 0, lat: null, lng: null }
    return () => {
      clearTimeout(timer.current)
      timer.current = null
    }
  }, [enabled, jobId])

  // Every new GPS position: send now, or schedule the trailing send
  useEffect(() => {
    if (!enabled || !position) return
    const previous = lastSent.current
    const samePlace = previous.lat === round6(position.lat) && previous.lng === round6(position.lng)
    const minGap = samePlace ? SAME_SPOT_RESEND_MS : SEND_EVERY_MS
    const wait = previous.at + minGap - Date.now()
    if (wait <= 0) {
      send()
    } else if (!timer.current) {
      timer.current = setTimeout(() => {
        timer.current = null
        send()
      }, wait)
    }
  }, [enabled, position, send])

  return enabled ? sync : { lastSentAt: null, error: null }
}
