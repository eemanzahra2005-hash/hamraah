// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { progress } from '../../api/progress'
import { prefersReducedMotion } from '../../hooks/useReducedMotion'
import styles from './TopProgress.module.scss'

const SHOW_AFTER_MS = 120 // a quicker answer never shows the bar (no flicker)

// UI round "professional tables": the thin blue bar at the very top of the
// window while the app loads something (like GitHub or YouTube).
//
// WHEN: api/progress.js counts the GET requests in flight (api/axios.js
// starts and ends the count; silent live refreshes are not counted), and a
// page change gives it a short pulse. useSyncExternalStore re-renders this
// component when the count goes from 0 to "busy" and back.
//
// HOW IT MOVES (Web Animations API, transform only):
//  - start: after 120 ms, it grows from the left (scaleX) quickly at first,
//    then slower and slower, and never reaches the end on its own ("trickle")
//  - finish: from wherever it is, it runs to the full width and fades out
//  - a new request while it fades: it continues from where it is
// With reduced motion it is a plain bar that appears and disappears.
// aria-hidden: screen readers learn about loading from aria-busy on the
// table itself, not from a decoration.
export function TopProgress() {
  const busy = useSyncExternalStore(progress.subscribe, progress.isBusy, () => false)
  const barRef = useRef(null)
  const running = useRef(null) // the current Animation object
  const { pathname } = useLocation()

  // A page change: a short pulse (the page itself may load data next)
  const shownPath = useRef(pathname)
  useEffect(() => {
    if (shownPath.current === pathname) return
    shownPath.current = pathname
    progress.pulse(300)
  }, [pathname])

  useEffect(() => {
    const bar = barRef.current
    if (!bar?.animate) return undefined // tests (jsdom) have no Web Animations
    const reduced = prefersReducedMotion()

    if (busy) {
      const timer = setTimeout(() => {
        const from = running.current ? currentScale(bar) : 0
        running.current?.cancel()
        running.current = reduced
          ? bar.animate([{ transform: 'scaleX(1)', opacity: 0.7 }], { duration: 1, fill: 'forwards' })
          : bar.animate(
              [
                { transform: `scaleX(${from})`, opacity: 1 },
                { transform: `scaleX(${Math.max(from, 0.35)})`, opacity: 1, offset: 0.08 },
                { transform: `scaleX(${Math.max(from, 0.7)})`, opacity: 1, offset: 0.35 },
                { transform: 'scaleX(0.92)', opacity: 1 },
              ],
              { duration: 9000, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)', fill: 'forwards' },
            )
      }, SHOW_AFTER_MS)
      return () => clearTimeout(timer)
    }

    // Not busy (any more): finish the bar if it was showing
    const shown = running.current
    if (!shown) return undefined
    const from = currentScale(bar)
    shown.cancel()
    const finish = bar.animate(
      reduced
        ? [{ opacity: 0.7 }, { opacity: 0 }]
        : [
            { transform: `scaleX(${from})`, opacity: 1 },
            { transform: 'scaleX(1)', opacity: 1, offset: 0.55 },
            { transform: 'scaleX(1)', opacity: 0 },
          ],
      { duration: reduced ? 150 : 480, easing: 'ease-out', fill: 'forwards' },
    )
    running.current = finish
    finish.onfinish = () => {
      if (running.current === finish) running.current = null
    }
    return undefined
  }, [busy])

  return <div ref={barRef} className={styles.bar} aria-hidden="true" />
}

// How wide the bar is right now: the "a" of transform: matrix(a, b, c, d, e, f)
function currentScale(element) {
  const match = /matrix\(([^,]+),/.exec(getComputedStyle(element).transform)
  const value = match ? Number(match[1]) : 0
  return Number.isFinite(value) ? Math.min(value, 1) : 0
}
