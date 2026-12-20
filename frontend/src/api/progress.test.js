// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { afterEach, describe, expect, it, vi } from 'vitest'
import { progress } from './progress'

// UI round "professional tables": the counter behind the top progress bar.

describe('progress store', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('is busy while at least one thing is running', () => {
    const seen = []
    const stop = progress.subscribe(() => seen.push(progress.isBusy()))
    const first = progress.start()
    const second = progress.start()
    expect(progress.isBusy()).toBe(true)
    first()
    expect(progress.isBusy()).toBe(true) // the second request is still running
    second()
    expect(progress.isBusy()).toBe(false)
    expect(seen).toEqual([true, true, true, false])
    stop()
  })

  it('done() twice does not count twice', () => {
    const a = progress.start()
    const b = progress.start()
    a()
    a() // e.g. the success AND the error path both call it
    expect(progress.isBusy()).toBe(true)
    b()
    expect(progress.isBusy()).toBe(false)
  })

  it('a page change pulses for a moment', () => {
    vi.useFakeTimers()
    progress.pulse(200)
    expect(progress.isBusy()).toBe(true)
    vi.advanceTimersByTime(200)
    expect(progress.isBusy()).toBe(false)
  })

  it('follows the user: only requests soon after an input count', () => {
    const now = Date.now()
    progress.markIntent()
    expect(progress.wanted(now + 500)).toBe(true)
    expect(progress.wanted(now + 30_000)).toBe(false) // a 30 s poll: no bar
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(progress.wanted()).toBe(true)
  })
})
