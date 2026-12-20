// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CountUp } from '../components/CountUp/CountUp'

// UI animations: the count-up numbers (hero facts, dashboard KPI cards).
// Fake timers also fake requestAnimationFrame, so the test can move the
// clock forward frame by frame instead of really waiting.
// useCountUp writes the counting text straight into the aria-hidden span
// (no React state per frame), so the tests read that span's text.
const live = (container) => container.querySelector('[aria-hidden="true"]')
const final = (container) => container.querySelector('.hm-count-final')

describe('useCountUp + <CountUp>', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    delete window.matchMedia
    delete window.IntersectionObserver
  })

  it('counts from 0 up to the end value and stops there', () => {
    const { container } = render(<CountUp end={45} suffix=" s" duration={1000} />)
    expect(live(container).textContent).toBe('0 s')

    act(() => vi.advanceTimersByTime(300))
    const middle = Number.parseInt(live(container).textContent, 10)
    expect(middle).toBeGreaterThan(0)
    expect(middle).toBeLessThan(45)

    act(() => vi.advanceTimersByTime(1000))
    expect(live(container).textContent).toBe('45 s')
  })

  it('does not start before the number is on screen', () => {
    // a fake IntersectionObserver that never reports "visible"
    window.IntersectionObserver = class {
      observe() {}
      disconnect() {}
    }
    const { container } = render(<CountUp end={15} suffix=" km" duration={500} />)
    act(() => vi.advanceTimersByTime(1000))
    expect(live(container).textContent).toBe('0 km')
  })

  it('a new value counts from the number on screen, not from 0', () => {
    const { container, rerender } = render(<CountUp end={10} duration={1000} />)
    act(() => vi.advanceTimersByTime(1100))
    expect(live(container).textContent).toBe('10')

    rerender(<CountUp end={20} duration={1000} />)
    act(() => vi.advanceTimersByTime(16))
    expect(Number(live(container).textContent)).toBeGreaterThanOrEqual(10) // never back to 0
    act(() => vi.advanceTimersByTime(1100))
    expect(live(container).textContent).toBe('20')
  })

  it('writes money like the final text: prefix, commas and 2 decimals', () => {
    const { container } = render(
      <CountUp end={1149.55} prefix="PKR " decimals={2} duration={1000}>
        PKR 1,149.55
      </CountUp>,
    )
    act(() => vi.advanceTimersByTime(400))
    expect(live(container).textContent).toMatch(/^PKR [\d,]+\.\d\d$/)
    act(() => vi.advanceTimersByTime(1000))
    expect(live(container).textContent).toBe('PKR 1,149.55')
  })

  it('reduced motion: the final number at once, no counting', () => {
    window.matchMedia = vi.fn((query) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    const { container } = render(<CountUp end={24} suffix="/7" />)
    expect(live(container).textContent).toBe('24/7')
  })

  it('keeps the final value for screen readers and hides the counting one', () => {
    const { container } = render(<CountUp end={15} suffix=" km" />)
    expect(final(container).textContent).toBe('15 km')
    // the counting copy is aria-hidden, so it is not announced as "0 km, 1 km..."
    expect(live(container)).toHaveAttribute('aria-hidden', 'true')
  })
})
