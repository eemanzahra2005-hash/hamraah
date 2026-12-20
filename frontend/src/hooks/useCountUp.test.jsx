// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { act, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CountUp } from '../components/CountUp/CountUp'
import { useCountUp } from './useCountUp'

// UI animations: the hero's count-up numbers.
// Fake timers also fake requestAnimationFrame, so the test can move the
// clock forward frame by frame instead of really waiting.
describe('useCountUp', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    delete window.matchMedia
  })

  it('counts from 0 up to the end value and stops there', () => {
    const { result } = renderHook(() => useCountUp(45, { duration: 1000 }))
    expect(result.current).toBe(0)

    act(() => vi.advanceTimersByTime(300))
    expect(result.current).toBeGreaterThan(0)
    expect(result.current).toBeLessThan(45)

    act(() => vi.advanceTimersByTime(1000))
    expect(result.current).toBe(45)
  })

  it('does not start before `start` is true (the number is not on screen yet)', () => {
    const { result } = renderHook(() => useCountUp(15, { duration: 500, start: false }))
    act(() => vi.advanceTimersByTime(1000))
    expect(result.current).toBe(0)
  })

  it('reduced motion: the final number at once, no counting', () => {
    window.matchMedia = vi.fn((query) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    const { result } = renderHook(() => useCountUp(24))
    expect(result.current).toBe(24)
  })

  it('<CountUp> keeps the final value for screen readers and hides the counting one', () => {
    render(<CountUp end={15} suffix=" km" />)
    expect(screen.getByText('15 km')).toHaveClass('hm-count-final')
    // the counting copy is aria-hidden, so it is not announced as "0 km, 1 km..."
    const live = screen.getByText((_, el) => el?.getAttribute('aria-hidden') === 'true')
    expect(live.textContent).toMatch(/ km$/)
  })
})
