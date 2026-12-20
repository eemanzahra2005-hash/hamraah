// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useLayoutEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from './useReducedMotion'

// UI round "professional tables": the blue pill behind the active filter
// chip (and the current page number) SLIDES to the chip you click.
//
// The chips have different widths ("All" vs "In progress"), so the pill must
// move AND change its width. Animating `width` makes the browser lay the
// row out again on every frame; this hook uses FLIP instead:
//   First   where the pill was (x, width), remembered from the last time
//   Last    put it at once where it must end: translateX(newX), new width
//   Invert  start an animation that draws it back at the old place, with
//           scaleX(oldWidth / newWidth) so it LOOKS as wide as before
//   Play    animate to translateX(newX) scaleX(1)
// Only transform runs during the 320 ms (GPU), and at the end the pill has
// its real width, so its round ends are not stretched.
// element.animate() is the Web Animations API: a CSS animation started from
// JavaScript, with keyframes computed from the measurements.
//
//   const ref = useFlipIndicator(activeKey)
//   <div ref={ref}> <span data-indicator /> <button aria-pressed="true"> ...
// activeKey: anything that changes when the active item (or its width) does.
export function useFlipIndicator(activeKey, selector = '[aria-pressed="true"]') {
  // The container comes from a CALLBACK ref kept in state, not useRef: it
  // can mount later than the hook. Pagination draws its page numbers only
  // when the first page of data has arrived; with a plain ref the effect had
  // already run with no container and, as activeKey (page 1) did not change,
  // never ran again, so the current page number stayed white on white until
  // another page was chosen. Now the container appearing re-runs the effect.
  const [box, setBox] = useState(null)
  const last = useRef(null)

  useLayoutEffect(() => {
    const pill = box?.querySelector(':scope > [data-indicator]')
    if (!box || !pill) {
      last.current = null
      return undefined
    }

    // Read every number first, THEN write. A write between two reads (the
    // old code set width, then read offsetHeight) makes the browser lay the
    // page out a second time just to answer the second read.
    const place = (animate) => {
      const active = box.querySelector(selector)
      if (!active) {
        pill.style.opacity = '0'
        last.current = null
        return
      }
      const x = active.offsetLeft
      const y = active.offsetTop
      const width = active.offsetWidth
      const height = active.offsetHeight
      pill.style.opacity = '1'
      pill.style.width = `${width}px`
      pill.style.height = `${height}px`
      pill.style.transform = `translate(${x}px, ${y}px)`
      const before = last.current
      last.current = { x, width }
      if (!animate || !before || !pill.animate || prefersReducedMotion()) return
      if (before.x === x && before.width === width) return
      pill.animate(
        [
          { transform: `translate(${before.x}px, ${y}px) scaleX(${before.width / width})` },
          { transform: `translate(${x}px, ${y}px) scaleX(1)` },
        ],
        { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      )
    }

    // WHEN to measure. Reading offsetLeft right here, inside React's commit,
    // forces the browser to lay out the whole page early, in the middle of
    // a long task (a Lighthouse trace of the list page showed ~330 ms at 4x
    // CPU). A ResizeObserver callback runs AFTER the browser's own layout
    // and BEFORE paint, so the same reads cost nothing there, and the pill is
    // still in place in the first painted frame. A new observer always
    // reports once, so its first call is "the active chip changed" (slide);
    // later calls are resizes: a web font, a rotated phone (jump, no slide).
    if (typeof ResizeObserver === 'undefined') {
      place(true) // old browsers and jsdom (tests)
      return undefined
    }
    let first = true
    const observer = new ResizeObserver(() => {
      place(first)
      first = false
    })
    observer.observe(box)
    return () => observer.disconnect()
  }, [box, activeKey, selector])

  return setBox
}
