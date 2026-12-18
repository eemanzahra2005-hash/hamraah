// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'

// Day 10: seconds left until `deadline` (a timestamp in ms), ticking 4 times
// a second so the 45 s ring moves smoothly. Returns 0 once it has passed.
//
//   const left = useCountdown(offer.deadline)   // 44.75, 44.5, ... 0
//
// The interval is cleared when the deadline changes or the component
// unmounts (the cleanup), so no timer keeps running for a closed offer.
export function useCountdown(deadline) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!deadline) return undefined
    const timer = setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= deadline) clearInterval(timer) // nothing left to count
    }, 250)
    return () => clearInterval(timer)
  }, [deadline])

  if (!deadline) return 0
  return Math.max(0, (deadline - now) / 1000)
}
