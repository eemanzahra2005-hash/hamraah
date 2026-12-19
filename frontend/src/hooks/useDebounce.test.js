// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDebounce } from './useDebounce'

// Day 13: useDebounce. Fake timers let the test move the clock forward by
// exact milliseconds instead of really waiting.
describe('useDebounce', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('returns the first value at once', () => {
    const { result } = renderHook(() => useDebounce('Isl', 400))
    expect(result.current).toBe('Isl')
  })

  it('a new value appears only after it stopped changing for the delay', () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 400), {
      initialProps: { value: 'I' },
    })
    rerender({ value: 'Isl' })
    act(() => vi.advanceTimersByTime(399))
    expect(result.current).toBe('I') // not yet
    act(() => vi.advanceTimersByTime(1))
    expect(result.current).toBe('Isl')
  })

  it('typing fast restarts the timer: only the LAST value comes out (one request)', () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 400), {
      initialProps: { value: '' },
    })
    for (const text of ['I', 'Is', 'Isl', 'Isla', 'Islamabad']) {
      rerender({ value: text })
      act(() => vi.advanceTimersByTime(100)) // less than 400 between letters
    }
    expect(result.current).toBe('')
    act(() => vi.advanceTimersByTime(300))
    expect(result.current).toBe('Islamabad')
  })

  it('uses 400 ms when no delay is given', () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value), {
      initialProps: { value: 'a' },
    })
    rerender({ value: 'b' })
    act(() => vi.advanceTimersByTime(400))
    expect(result.current).toBe('b')
  })
})
