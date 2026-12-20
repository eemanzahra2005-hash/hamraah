// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useState } from 'react'

// Custom hook: is this element on the screen yet?
//
//   const [ref, inView] = useInView()
//   <section ref={ref} className={inView ? 'is-visible' : ''}>
//
// It uses the browser's IntersectionObserver: the browser itself tells us
// when the element enters the viewport. Much cheaper than listening to every
// scroll event and measuring the element each time.
//
// Options:
//   once        stop watching after the first time (default true): a card
//               fades in once, not every time you scroll past it
//   rootMargin  shrink the viewport: '0px 0px -8% 0px' = the element must be
//               8% above the bottom edge, so the animation is really seen
//   threshold   0 = one pixel is enough (also works for very tall sections)
export function useInView({ once = true, rootMargin = '0px 0px -8% 0px', threshold = 0 } = {}) {
  // No IntersectionObserver (old browser, tests): show everything at once
  const supported = typeof window !== 'undefined' && 'IntersectionObserver' in window
  const [inView, setInView] = useState(!supported)

  // A callback ref (instead of useRef + useEffect): React calls it with the
  // element as soon as it is on the page, also when it appears later (e.g.
  // after a loading skeleton). React 19 runs the function it RETURNS when the
  // element goes away: the cleanup (stop watching, no memory leak).
  //
  // Performance: the ref only starts the observer, it does NOT store the
  // element in state. A setState inside a ref would make React render every
  // revealed section a second time, synchronously, during the very first
  // render of the page; on a phone that one long task made the landing page
  // feel stuck (Lighthouse "Total Blocking Time" doubled).
  const ref = useCallback(
    (element) => {
      if (!element || !supported) return undefined
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            setInView(true)
            if (once) observer.disconnect() // seen once: stop watching
          } else if (!once) {
            setInView(false)
          }
        },
        { rootMargin, threshold },
      )
      observer.observe(element)
      return () => observer.disconnect()
    },
    [supported, once, rootMargin, threshold],
  )

  return [ref, inView]
}
