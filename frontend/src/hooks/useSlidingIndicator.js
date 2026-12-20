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
//
// Logo + sidebar animations: on every move (not the first placement) it also
// sets data-indicator-move="a" / "b", taking turns. The CSS gives each value
// its own (identical) keyframes, so the new name RESTARTS the animation: the
// sidebar's accent bar stretches like a drop each time the pill slides.
// The item's distance from the top of the container. offsetTop is measured
// from the item's "offset parent", which is normally the container. But
// while a menu item plays its slide-in animation it has a transform, and a
// transformed element becomes the offset parent of what is inside it: the
// link then reports offsetTop 0 (measured from its own <li>). Adding up the
// offsets of every parent until the container gives the right number in
// both cases (found when a portal page was opened directly: the pill sat on
// "Overview" because the first measurement happened during the animation).
// offsetTop ignores transforms, so the slide-in itself does not change it.
function offsetWithin(element, container) {
  let top = 0
  let node = element
  while (node && node !== container) {
    top += node.offsetTop
    node = node.offsetParent
  }
  return top
}

export function useSlidingIndicator(activeKey, selector = '[aria-current="page"]') {
  const ref = useRef(null)
  const moves = useRef(0)

  useLayoutEffect(() => {
    const container = ref.current
    if (!container) return undefined

    // UI round "professional tables" (performance): read first, then write.
    // The old order set --hm-indicator-opacity on the <nav> and THEN read
    // offsetTop: a custom property is inherited, so the write made the
    // browser recompute the styles of the whole sidebar before answering.
    const place = () => {
      const active = container.querySelector(selector)
      const y = active ? offsetWithin(active, container) : 0
      const height = active ? active.offsetHeight : 0
      container.style.setProperty('--hm-indicator-opacity', active ? '1' : '0')
      if (!active) return
      container.style.setProperty('--hm-indicator-y', `${y}px`)
      container.style.setProperty('--hm-indicator-h', `${height}px`)
    }
    // The first placement must not slide in from the top: the transition is
    // switched on (data-indicator-ready) only in the frame AFTER the first
    // placement was painted.
    let frame = 0
    const measure = () => {
      place()
      if (!frame) frame = requestAnimationFrame(() => container.setAttribute('data-indicator-ready', ''))
    }

    if (container.hasAttribute('data-indicator-ready')) {
      moves.current += 1
      container.setAttribute('data-indicator-move', moves.current % 2 ? 'a' : 'b')
    }

    // WHEN to measure: in a ResizeObserver callback, which runs AFTER the
    // browser's own layout and before paint, so the reads cost nothing and
    // the pill is still right in the first painted frame. Measuring here,
    // inside React's commit, forced the first layout of the whole dashboard
    // early, in the middle of a long task (~330 ms at 4x CPU in a trace).
    // A new observer reports once at the start (the placement), then again
    // whenever sizes change (web font loaded, window resized).
    // Without ResizeObserver (old browsers, jsdom): measure now, as before.
    let observer = null
    if (typeof ResizeObserver === 'undefined') measure()
    else {
      observer = new ResizeObserver(measure)
      observer.observe(container)
    }

    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
    }
  }, [activeKey, selector])

  return ref
}
