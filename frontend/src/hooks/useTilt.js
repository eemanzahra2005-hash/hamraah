// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useRef } from 'react'
import { useReducedMotion } from './useReducedMotion'

// Only a real mouse (or pen) can "hover": on touch screens there is no
// pointer to follow, so the card stays flat
const FINE_POINTER = '(hover: hover) and (pointer: fine)'

// Video backgrounds (landing hero): the glass card tilts in 3D with the mouse.
//
// The hook writes two CSS custom properties on the returned element:
//   --tilt-x  from -1 (pointer at the left edge) to 1 (right edge)
//   --tilt-y  from -1 (top edge) to 1 (bottom edge)
// and data-tilting="true" while the pointer is inside. The CSS turns them into
// rotateX/rotateY, a moving glare and a small depth shift of the floating
// chips (Hero.module.scss), so the numbers live in one place: the stylesheet.
//
// Why not React state? A pointermove fires up to 120 times a second; a state
// update would re-render the whole hero each time. Writing a CSS variable is
// one style change, done at most once per frame (requestAnimationFrame).
export function useTilt() {
  const ref = useRef(null)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    const area = ref.current
    if (!area || reducedMotion || !window.matchMedia?.(FINE_POINTER).matches) return undefined

    let frame = 0
    let pointer = null // the last pointer position, null = left the area
    const apply = () => {
      frame = 0
      if (!pointer) {
        area.style.setProperty('--tilt-x', '0')
        area.style.setProperty('--tilt-y', '0')
        delete area.dataset.tilting
        return
      }
      const rect = area.getBoundingClientRect()
      const x = ((pointer.x - rect.left) / rect.width) * 2 - 1
      const y = ((pointer.y - rect.top) / rect.height) * 2 - 1
      // clamp: the pointer can be a pixel outside on the leave frame
      area.style.setProperty('--tilt-x', Math.max(-1, Math.min(1, x)).toFixed(3))
      area.style.setProperty('--tilt-y', Math.max(-1, Math.min(1, y)).toFixed(3))
      area.dataset.tilting = 'true'
    }
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(apply)
    }
    const onMove = (event) => {
      if (event.pointerType === 'touch') return
      pointer = { x: event.clientX, y: event.clientY }
      queue()
    }
    const onLeave = () => {
      pointer = null
      queue()
    }

    area.addEventListener('pointermove', onMove)
    area.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(frame)
      area.removeEventListener('pointermove', onMove)
      area.removeEventListener('pointerleave', onLeave)
      area.style.removeProperty('--tilt-x')
      area.style.removeProperty('--tilt-y')
      delete area.dataset.tilting
    }
  }, [reducedMotion])

  return ref
}
