// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCountUp } from '../../hooks/useCountUp'
import { useInView } from '../../hooks/useInView'

// A number that counts up from 0 when it comes on screen, e.g. the hero's
// "15 km". Two layers in one grid cell (.hm-count in _motion.scss):
// - the FINAL value: invisible, but it keeps the width (nothing jumps while
//   the digits change) and screen readers read it
// - the counting value on top, hidden from screen readers (aria-hidden), so
//   they do not hear "0, 1, 2, 3..."
export function CountUp({ end, prefix = '', suffix = '', duration }) {
  const [ref, inView] = useInView()
  const value = useCountUp(end, { duration, start: inView })

  return (
    <span ref={ref} className="hm-count">
      <span className="hm-count-final">
        {prefix}
        {end}
        {suffix}
      </span>
      <span aria-hidden="true">
        {prefix}
        {value}
        {suffix}
      </span>
    </span>
  )
}
