// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { describe, expect, it } from 'vitest'
import { describeRange, presetOf } from './dateRange'
import { pktDaysAgo, pktToday, timeAgo } from './format'
import { pageList } from './pagination'

// UI round "professional tables": the small pure helpers behind the tables
// (page buttons, date presets, "4 hours ago"). Pure functions are the
// easiest thing to test: same input, same output, no DOM.

describe('pageList (the page buttons)', () => {
  it('shows every page when there are few', () => {
    expect(pageList(1, 1)).toEqual([1])
    expect(pageList(2, 5)).toEqual([1, 2, 3, 4, 5])
  })

  it('keeps the first, the last and two on each side, with "…" for gaps', () => {
    expect(pageList(6, 20)).toEqual([1, '…', 4, 5, 6, 7, 8, '…', 20])
    expect(pageList(1, 20)).toEqual([1, 2, 3, '…', 20])
    expect(pageList(20, 20)).toEqual([1, '…', 18, 19, 20])
  })

  it('never hides a single page behind "…"', () => {
    // 1 … 3 would hide only page 2: show it instead
    expect(pageList(5, 9)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
  })
})

describe('date presets', () => {
  it('recognises Today / 7 days / 30 days and labels them', () => {
    const today = pktToday()
    expect(presetOf(today, today)?.key).toBe('today')
    expect(presetOf(pktDaysAgo(6), today)?.key).toBe('7d')
    expect(presetOf(pktDaysAgo(29), today)?.key).toBe('30d')
    expect(describeRange(today, today)).toBe('Today')
    expect(describeRange(pktDaysAgo(6), today)).toBe('Last 7 days')
  })

  it('describes a custom range', () => {
    expect(presetOf('2026-12-01', '2026-12-05')).toBeNull()
    expect(describeRange('2026-12-01', '2026-12-05')).toMatch(/1 Dec.*5 Dec/)
    expect(describeRange('2026-12-01', '')).toMatch(/^From 1 Dec/)
    expect(describeRange('', '2026-12-05')).toMatch(/^Until 5 Dec/)
  })
})

describe('timeAgo (relative time)', () => {
  const now = Date.parse('2026-12-20T12:00:00Z')
  const ago = (ms) => new Date(now - ms).toISOString()

  it('speaks like a person', () => {
    expect(timeAgo(ago(10_000), now)).toBe('just now')
    expect(timeAgo(ago(2 * 60_000), now)).toBe('2 minutes ago')
    expect(timeAgo(ago(4 * 3_600_000), now)).toBe('4 hours ago')
    expect(timeAgo(ago(26 * 3_600_000), now)).toBe('yesterday')
    expect(timeAgo(ago(3 * 86_400_000), now)).toBe('3 days ago')
  })
})
