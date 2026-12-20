// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'
import { useReducedMotion } from './useReducedMotion'

// ease-out-cubic: fast at the start, slows down near the end
const easeOutCubic = (t) => 1 - (1 - t) ** 3

// Custom hook: counts from 0 up to `end` once `start` is true.
//
//   const value = useCountUp(15, { start: inView }) // 0, 1, 3, ... 15
//
// requestAnimationFrame runs the update right before each screen refresh
// (about 60 times a second) and pauses in a hidden tab, so it is smoother
// and cheaper than setInterval. Reduced motion: the final number at once.
export function useCountUp(end, { duration = 1400, start = true } = {}) {
  const reduced = useReducedMotion()
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (!start || reduced) return undefined
    let frame = 0
    let startedAt = null
    const step = (now) => {
      startedAt ??= now
      const progress = Math.min((now - startedAt) / duration, 1)
      setValue(Math.round(easeOutCubic(progress) * end))
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    // Cleanup: stop counting if the component disappears
    return () => cancelAnimationFrame(frame)
  }, [end, duration, start, reduced])

  return reduced ? end : value
}
