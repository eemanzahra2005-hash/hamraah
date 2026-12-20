// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Video backgrounds: the hero card's 3D tilt writes --tilt-x / --tilt-y
// (-1..1) for a mouse, ignores touch, and resets when the pointer leaves.
import { fireEvent, render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useTilt } from './useTilt'

function Card() {
  const ref = useTilt()
  return <div ref={ref} data-testid="area" />
}

let media = {}

beforeEach(() => {
  media = { '(hover: hover) and (pointer: fine)': true }
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query) => ({ matches: Boolean(media[query]), addEventListener() {}, removeEventListener() {} })),
  )
  // run the frame at once. It returns id 0, as if the frame had already
  // finished: a real frame runs later, after the hook has stored its id
  vi.stubGlobal('requestAnimationFrame', (callback) => {
    callback()
    return 0
  })
  vi.stubGlobal('cancelAnimationFrame', () => {})
  return () => vi.unstubAllGlobals()
})

function renderArea() {
  const view = render(<Card />)
  const area = view.getByTestId('area')
  // a 200 x 100 box at (100, 50)
  area.getBoundingClientRect = () => ({ left: 100, top: 50, width: 200, height: 100, right: 300, bottom: 150 })
  return { ...view, area }
}

describe('useTilt', () => {
  it('turns the mouse position into -1..1 and resets on leave', () => {
    const { area } = renderArea()

    fireEvent.pointerMove(area, { clientX: 300, clientY: 50, pointerType: 'mouse' }) // top-right corner
    expect(area.style.getPropertyValue('--tilt-x')).toBe('1.000')
    expect(area.style.getPropertyValue('--tilt-y')).toBe('-1.000')
    expect(area).toHaveAttribute('data-tilting', 'true')

    fireEvent.pointerMove(area, { clientX: 150, clientY: 125, pointerType: 'mouse' })
    expect(area.style.getPropertyValue('--tilt-x')).toBe('-0.500')
    expect(area.style.getPropertyValue('--tilt-y')).toBe('0.500')

    fireEvent.pointerLeave(area)
    expect(area.style.getPropertyValue('--tilt-x')).toBe('0')
    expect(area).not.toHaveAttribute('data-tilting')
  })

  it('ignores touch, and does nothing without a fine pointer or with reduced motion', () => {
    const touch = renderArea()
    fireEvent.pointerMove(touch.area, { clientX: 300, clientY: 50, pointerType: 'touch' })
    expect(touch.area.style.getPropertyValue('--tilt-x')).toBe('')
    touch.unmount()

    media = { '(hover: hover) and (pointer: fine)': false }
    const phone = renderArea()
    fireEvent.pointerMove(phone.area, { clientX: 300, clientY: 50, pointerType: 'mouse' })
    expect(phone.area.style.getPropertyValue('--tilt-x')).toBe('')
    phone.unmount()

    media = { '(hover: hover) and (pointer: fine)': true, '(prefers-reduced-motion: reduce)': true }
    const calm = renderArea()
    fireEvent.pointerMove(calm.area, { clientX: 300, clientY: 50, pointerType: 'mouse' })
    expect(calm.area.style.getPropertyValue('--tilt-x')).toBe('')
  })
})
