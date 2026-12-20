// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Video backgrounds: WHEN a background video may play. Kept apart from the
// component (plain functions, easy to unit-test, and the component file then
// exports only a component, which keeps React Fast Refresh working).

export const SMALL_SCREEN = '(max-width: 767.98px)'

// Networks too slow (or too expensive) for a decorative video. effectiveType is
// the browser's own estimate from measured speed, not the radio type.
const SLOW_NETWORKS = new Set(['slow-2g', '2g', '3g'])

// Why the poster must stay alone, or null when the video may play:
// - 'reduced-motion': the person asked the OS for less motion (accessibility)
// - 'save-data': the browser's "Lite mode" / data saver is on
// - 'slow-network': effectiveType is 3g or slower
// - 'mobile-data': the connection is cellular (Chrome on Android reports this)
// - 'no-video': the browser has no <video> playback at all
// Each check is a "may we spend the person's data and battery on decoration?"
// question; the poster carries the same picture for free.
export function videoBlockReason() {
  if (typeof window === 'undefined') return 'no-video'
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'reduced-motion'
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection
  if (connection?.saveData) return 'save-data'
  if (SLOW_NETWORKS.has(connection?.effectiveType)) return 'slow-network'
  if (connection?.type === 'cellular') return 'mobile-data'
  if (typeof HTMLVideoElement === 'undefined') return 'no-video'
  return null
}

// Run `callback` only after the page has finished loading and the main thread
// is idle, so a background video never competes with the first paint (the
// Largest Contentful Paint and the JavaScript the page needs to become usable).
// Returns a cancel function for the effect cleanup.
export function afterFirstPaint(callback) {
  let idleId = 0
  let timer = 0
  let cancelled = false
  const run = () => !cancelled && callback()
  const schedule = () => {
    if (cancelled) return
    if (typeof window.requestIdleCallback === 'function') {
      // timeout: start within 2 s even on a busy page
      idleId = window.requestIdleCallback(run, { timeout: 2000 })
    } else {
      timer = window.setTimeout(run, 300) // Safari has no requestIdleCallback
    }
  }
  if (document.readyState === 'complete') schedule()
  else window.addEventListener('load', schedule, { once: true })

  return () => {
    cancelled = true
    window.removeEventListener('load', schedule)
    if (idleId) window.cancelIdleCallback?.(idleId)
    window.clearTimeout(timer)
  }
}
