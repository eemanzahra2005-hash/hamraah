// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useLayoutEffect, useRef } from 'react'

// Custom hook for a "sliding indicator": ONE highlight that moves to the
// active item (the sidebar's current page), instead of each item switching
// its own background on and off.
//
//   const navRef = useSlidingIndicator(pathname)
//   <nav ref={navRef}> ... <a aria-current="page"> ... </nav>
//
// It measures where the active item is (offsetTop / offsetHeight) and writes
// the numbers into CSS custom properties on the container. The CSS moves a
// pseudo-element there with transform: translateY(...) and a transition, so
// the movement itself is pure CSS.
// useLayoutEffect (not useEffect): runs after React updates the DOM but
// BEFORE the browser paints, so the indicator never flashes in the wrong place.
export function useSlidingIndicator(activeKey, selector = '[aria-current="page"]') {
  const ref = useRef(null)

  useLayoutEffect(() => {
    const container = ref.current
    if (!container) return undefined

    const place = () => {
      const active = container.querySelector(selector)
      container.style.setProperty('--hm-indicator-opacity', active ? '1' : '0')
      if (!active) return
      container.style.setProperty('--hm-indicator-y', `${active.offsetTop}px`)
      container.style.setProperty('--hm-indicator-h', `${active.offsetHeight}px`)
    }
    place()

    // The first placement must not slide in from the top: the transition is
    // switched on (data-indicator-ready) only after the first frame
    const frame = requestAnimationFrame(() => container.setAttribute('data-indicator-ready', ''))

    // Sizes can change later (web font loaded, window resized): measure again
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    observer?.observe(container)

    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
    }
  }, [activeKey, selector])

  return ref
}
