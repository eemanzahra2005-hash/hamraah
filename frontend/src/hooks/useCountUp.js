// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useLayoutEffect, useRef } from 'react'
import { useReducedMotion } from './useReducedMotion'

// ease-out-cubic: fast at the start, slows down near the end
const easeOutCubic = (t) => 1 - (1 - t) ** 3

// Custom hook: counts a number up to `end` once `start` is true.
//
//   const ref = useCountUp(15, { start: inView, format: (n) => `${Math.round(n)} km` })
//   <span ref={ref} />           // 0 km, 1 km, 3 km ... 15 km
//
// requestAnimationFrame runs the update right before each screen refresh
// (about 60 times a second) and pauses in a hidden tab, so it is smoother
// and cheaper than setInterval.
//
// Performance (logo + sidebar animations): the hook writes the text straight
// into the element (textContent) instead of calling setState on every frame.
// A dashboard has up to 9 counting numbers; with state, React would render
// all 9 cards ~80 times in 1.4 s. The element must therefore be EMPTY in the
// JSX (React never puts its own text in it, so the two never fight).
//
// When `end` changes later (a live dashboard refreshes 12 -> 14), it counts
// from the number on screen to the new one. Reduced motion: the final
// number at once.
export function useCountUp(end, { duration = 1400, start = true, format = String } = {}) {
  const reduced = useReducedMotion()
  const ref = useRef(null)
  const shown = useRef(0) // the number on screen right now
  const animating = useRef(false)
  const formatRef = useRef(format)

  // Keep the latest format function; if it changed while nothing is
  // counting (e.g. a new suffix), rewrite the text with it
  useLayoutEffect(() => {
    formatRef.current = format
    if (!animating.current && ref.current) ref.current.textContent = format(shown.current)
  })

  // useLayoutEffect: the first text is written before the browser paints,
  // so the element is never seen empty
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return undefined
    const write = (value) => {
      shown.current = value
      const text = formatRef.current(value)
      if (element.textContent !== text) element.textContent = text // only when it changed
    }

    if (reduced) {
      write(end)
      return undefined
    }
    if (!start || shown.current === end) {
      write(shown.current)
      return undefined
    }

    const from = shown.current
    let frame = 0
    let startedAt = null
    animating.current = true
    const step = (now) => {
      startedAt ??= now
      const progress = Math.min((now - startedAt) / duration, 1)
      write(from + (end - from) * easeOutCubic(progress))
      if (progress < 1) frame = requestAnimationFrame(step)
      else animating.current = false
    }
    frame = requestAnimationFrame(step)
    // Cleanup: stop counting if the number changes again or the card goes
    // away; the next count starts from the number on screen
    return () => {
      cancelAnimationFrame(frame)
      animating.current = false
    }
  }, [end, duration, start, reduced])

  return ref
}
