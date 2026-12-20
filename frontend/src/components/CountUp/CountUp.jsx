// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useMemo } from 'react'
import { useCountUp } from '../../hooks/useCountUp'
import { useInView } from '../../hooks/useInView'

// A number that counts up when it comes on screen, e.g. the hero's "15 km"
// or a dashboard's "PKR 12,400". Two layers in one grid cell (.hm-count in
// _motion.scss):
// - the FINAL value: invisible, but it keeps the width (nothing jumps while
//   the digits change) and screen readers read it
// - the counting value on top, hidden from screen readers (aria-hidden), so
//   they do not hear "0, 1, 2, 3..."; useCountUp writes its text
//
// decimals / grouping: how the counting number is written, so that it looks
// exactly like the final one ("1,149.55": 2 decimals, with commas).
// children: the final text when the caller already has it formatted.
export function CountUp({ end, prefix = '', suffix = '', decimals = 0, grouping = true, duration, children }) {
  const [viewRef, inView] = useInView()
  // Intl.NumberFormat: the same Pakistani number style as utils/format.js
  const numbers = useMemo(
    () =>
      new Intl.NumberFormat('en-PK', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
        useGrouping: grouping,
      }),
    [decimals, grouping],
  )
  const format = useCallback((value) => `${prefix}${numbers.format(value)}${suffix}`, [prefix, suffix, numbers])
  const liveRef = useCountUp(end, { duration, start: inView, format })

  return (
    <span ref={viewRef} className="hm-count">
      <span className="hm-count-final">{children ?? format(end)}</span>
      {/* Empty on purpose: useCountUp writes the counting text here */}
      <span ref={liveRef} aria-hidden="true" />
    </span>
  )
}
