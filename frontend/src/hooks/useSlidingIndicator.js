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

    const place = () => {
      const active = container.querySelector(selector)
      container.style.setProperty('--hm-indicator-opacity', active ? '1' : '0')
      if (!active) return
      container.style.setProperty('--hm-indicator-y', `${offsetWithin(active, container)}px`)
      container.style.setProperty('--hm-indicator-h', `${active.offsetHeight}px`)
    }
    place()

    if (container.hasAttribute('data-indicator-ready')) {
      moves.current += 1
      container.setAttribute('data-indicator-move', moves.current % 2 ? 'a' : 'b')
    }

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
