// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../api/errors'
import { providerApi } from '../api/providerApi'
import { requestsApi } from '../api/requestsApi'
import { SOCKET_EVENTS } from '../api/socket'
import { useLocationSync } from '../hooks/useLocationSync'
import { useSocket, useSocketEvent } from '../hooks/useSocket'
import { useToast } from '../hooks/useToast'
import { useWatchPosition } from '../hooks/useWatchPosition'
import { showBrowserNotification } from '../utils/browserNotify'
import { formatDistance } from '../utils/format'
import { ProviderContext } from './ProviderContext'

export const OFFER_SECONDS = 45 // backend OFFER_TIMEOUT_SECONDS
const OFFER_RECHECK_MS = 10_000 // is the open offer still there? (customer may cancel)

// A 409 on accept means we lost a race. The backend's message says which one.
function lostRaceTitle(message) {
  if (/already (ACCEPTED|ON_THE_WAY|ARRIVED|IN_PROGRESS|COMPLETED)/.test(message))
    return 'Another provider took this job'
  if (/CANCELLED/.test(message)) return 'The customer cancelled'
  if (/expired/i.test(message)) return 'Offer expired'
  return 'This job is no longer available'
}

// GET /requests/offers/mine row -> the offer the modal shows. The deadline
// comes from the SERVER's secondsLeft, so a wrong clock on the phone cannot
// make the ring show more (or less) time than the provider really has.
const fromServer = (row) => ({
  offerId: row.offerId,
  requestId: row.requestId,
  service: row.service,
  distanceKm: row.distanceKm,
  etaMinutes: row.etaMinutes,
  priceEstimate: row.priceEstimate,
  expiresAt: row.expiresAt,
  deadline: Date.now() + row.secondsLeft * 1000,
  details: row, // address, map point, vehicle, price lines, earning split
  busy: null,
})

// Day 10: state of the whole provider portal, in ONE provider component
// (mounted by ProviderShell around every /provider page), so it survives
// moving between pages: the online switch, the GPS sync and an incoming
// offer keep working whichever page is open.
export function ProviderProvider({ children }) {
  const toast = useToast()
  const navigate = useNavigate()
  const { connected } = useSocket()

  // ---------- 1. Profile + approval status (GET /providers/me) ----------
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState(null)
  const [profileVersion, setProfileVersion] = useState(0)
  const refreshProfile = useCallback(() => setProfileVersion((value) => value + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    providerApi
      .me(controller.signal)
      .then((data) => {
        setProfile(data)
        setProfileError(null)
      })
      .catch((error) => {
        if (!controller.signal.aborted) setProfileError(getErrorMessage(error))
      })
    return () => controller.abort()
  }, [profileVersion])

  const approved = profile?.verificationStatus === 'APPROVED'
  const isOnline = Boolean(approved && profile?.isOnline)

  // ---------- 2. Dashboard numbers + the running job (Day 10 stats) ----------
  const [stats, setStats] = useState(null)
  const [statsVersion, setStatsVersion] = useState(0)
  const refreshStats = useCallback(() => setStatsVersion((value) => value + 1), [])

  useEffect(() => {
    if (!approved) return undefined
    const controller = new AbortController()
    providerApi
      .stats(controller.signal)
      .then(setStats)
      .catch(() => {}) // the dashboard shows "—" and tries again on the next event
    return () => controller.abort()
  }, [approved, statsVersion])

  const activeJob = approved ? (stats?.activeJob ?? null) : null

  // Any status change of MY job (I am in its events through my user room):
  // the current-job card, the GPS target and today's numbers change
  useSocketEvent(SOCKET_EVENTS.REQUEST_STATUS, () => {
    if (approved) refreshStats()
  })

  // ---------- 3. Online / offline ----------
  const [toggling, setToggling] = useState(false)
  const setOnline = useCallback(
    async (next) => {
      setToggling(true)
      try {
        const result = await providerApi.setAvailability(next)
        setProfile((current) => (current ? { ...current, isOnline: result.isOnline } : current))
        toast.success(result.message, next ? 'You are online' : 'You are offline')
        refreshStats()
      } catch (error) {
        // e.g. 409 "You have an active job ... Complete it before going offline"
        toast.error(getErrorMessage(error), next ? 'Could not go online' : 'Could not go offline')
      } finally {
        setToggling(false)
      }
    },
    [toast, refreshStats],
  )

  // ---------- 4. GPS: watchPosition while online, sent every 5 s ----------
  // Paused while the demo simulation drives the marker (two sources of
  // positions would make the map jump between them)
  const [locationPaused, setLocationPaused] = useState(false)
  const gps = useWatchPosition(isOnline)
  const sync = useLocationSync({
    position: gps.position,
    enabled: isOnline && !locationPaused,
    jobId: activeJob?.id ?? null,
  })

  // ---------- 5. Job offers (45 s each) ----------
  const [offer, setOffer] = useState(null)
  // The newest offer for async code (a socket handler or a timer may run
  // between renders, when the state variable is already out of date)
  const offerRef = useRef(null)
  const putOffer = useCallback((next) => {
    offerRef.current = typeof next === 'function' ? next(offerRef.current) : next
    setOffer(offerRef.current)
  }, [])

  // Sound-free alert: vibration on phones + a system notification when the
  // tab is in the background (only if the provider allowed notifications)
  const alertNewOffer = useCallback((event) => {
    navigator.vibrate?.([300, 150, 300])
    showBrowserNotification(`New ${event.service?.name ?? ''} job`.trim(), {
      body: `${formatDistance(event.distanceKm)} away · about ${event.etaMinutes} min · accept within ${OFFER_SECONDS} s`,
      tag: `offer-${event.offerId}`,
    })
  }, [])

  // GET /requests/offers/mine: the full card for the open offer, or the
  // offer we missed while the socket was down / the page was reloading
  const loadOffers = useCallback(
    async ({ announce = false } = {}) => {
      let list
      try {
        list = await requestsApi.offers()
      } catch {
        return // offline or not online any more: the next event tries again
      }
      const current = offerRef.current
      if (current?.busy) return // accepting / rejecting right now
      const same = current && list.find((row) => row.offerId === current.offerId)
      if (same) {
        putOffer((open) => (open?.offerId === same.offerId ? { ...open, ...fromServer(same), busy: open.busy } : open))
        return
      }
      if (current) {
        // Gone from the server before our 45 s ended: the customer cancelled
        // (or, in the last second, it simply expired)
        putOffer(null)
        if (current.deadline - Date.now() > 2_000) {
          toast.warning('The customer cancelled or the job moved on.', 'Offer withdrawn')
        }
      }
      const next = list[0]
      if (next) {
        putOffer(fromServer(next))
        if (announce) alertNewOffer(next)
      }
    },
    [putOffer, toast, alertNewOffer],
  )

  // Live: "offer:new" reaches only MY socket (room user:<my id>)
  useSocketEvent(SOCKET_EVENTS.OFFER_NEW, (event) => {
    const expires = Date.parse(event.expiresAt)
    putOffer({
      ...event,
      deadline: Math.min(Number.isFinite(expires) ? expires : Infinity, Date.now() + OFFER_SECONDS * 1000),
      details: null, // filled in by loadOffers() just below
      busy: null,
    })
    alertNewOffer(event)
    loadOffers()
  })

  // Going online (or opening the portal while online): any open offer?
  // Going offline: an offer on screen cannot be accepted any more.
  useEffect(() => {
    if (isOnline) loadOffers({ announce: true })
    else putOffer(null)
  }, [isOnline, loadOffers, putOffer])

  // Back after a socket drop: events may have been missed
  const wasConnected = useRef(connected)
  useEffect(() => {
    if (connected && !wasConnected.current && isOnline) {
      loadOffers({ announce: true })
      refreshStats()
    }
    wasConnected.current = connected
  }, [connected, isOnline, loadOffers, refreshStats])

  // While an offer is open, check every 10 s that it still exists
  const openOfferId = offer?.offerId ?? null
  useEffect(() => {
    if (!openOfferId) return undefined
    const timer = setInterval(() => loadOffers(), OFFER_RECHECK_MS)
    return () => clearInterval(timer)
  }, [openOfferId, loadOffers])

  const acceptOffer = useCallback(async () => {
    const current = offerRef.current
    if (!current || current.busy) return
    putOffer({ ...current, busy: 'accept' })
    try {
      const request = await requestsApi.accept(current.requestId)
      putOffer(null)
      toast.success(`Head to ${request.address}.`, 'Job accepted')
      refreshStats()
      navigate(`/provider/jobs/${request.id}`)
    } catch (error) {
      const message = getErrorMessage(error)
      if (error?.response?.status === 409) {
        // Lost the race (or the customer cancelled): nothing to retry
        putOffer(null)
        toast.warning(message, lostRaceTitle(message))
      } else {
        putOffer((open) => (open ? { ...open, busy: null } : open))
        toast.error(message, 'Could not accept the job')
      }
    }
  }, [putOffer, toast, refreshStats, navigate])

  const rejectOffer = useCallback(
    async (reason) => {
      const current = offerRef.current
      if (!current || current.busy) return
      putOffer({ ...current, busy: 'reject' })
      try {
        await requestsApi.reject(current.requestId, reason)
        toast.info('The job goes to the next provider.', 'Offer rejected')
      } catch (error) {
        // 409 = already gone: the offer closes either way
        if (error?.response?.status !== 409) toast.error(getErrorMessage(error), 'Could not reject the job')
      } finally {
        putOffer(null)
        refreshStats()
      }
    },
    [putOffer, toast, refreshStats],
  )

  // The ring reached 0: the server expires it too and asks the next provider
  const expireOffer = useCallback(
    (offerId) => {
      const current = offerRef.current
      if (!current || current.offerId !== offerId || current.busy) return
      putOffer(null)
      toast.info(
        `You did not answer in ${OFFER_SECONDS} seconds, so the job went to the next provider.`,
        'Offer expired',
      )
      refreshStats()
    },
    [putOffer, toast, refreshStats],
  )

  // ---------- The context value ----------
  // useMemo: a new object only when something in it changed, so pages that
  // read the context do not re-render for nothing
  const location = useMemo(
    () => ({
      position: gps.position,
      status: gps.status, // 'off' | 'waiting' | 'ok' | 'denied' | 'error' | 'unsupported'
      error: gps.error,
      lastSentAt: sync.lastSentAt,
      sendError: sync.error, // e.g. outside Islamabad/Rawalpindi
      paused: locationPaused,
    }),
    [gps.position, gps.status, gps.error, sync.lastSentAt, sync.error, locationPaused],
  )
  const value = useMemo(
    () => ({
      profile,
      profileError,
      profileLoading: !profile && !profileError,
      approved,
      refreshProfile,
      profileUpdated: setProfile,
      isOnline,
      toggling,
      setOnline,
      stats,
      activeJob,
      refreshStats,
      location,
      setLocationPaused,
      offer,
      acceptOffer,
      rejectOffer,
      expireOffer,
    }),
    [
      profile,
      profileError,
      approved,
      refreshProfile,
      isOnline,
      toggling,
      setOnline,
      stats,
      activeJob,
      refreshStats,
      location,
      offer,
      acceptOffer,
      rejectOffer,
      expireOffer,
    ],
  )

  return <ProviderContext.Provider value={value}>{children}</ProviderContext.Provider>
}
