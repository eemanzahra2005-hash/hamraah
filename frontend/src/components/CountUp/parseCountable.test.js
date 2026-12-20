// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { describe, expect, it } from 'vitest'
import { parseCountable } from './parseCountable'

// Logo + sidebar animations: which KPI values may count up (a pure function,
// so it is tested without React)
describe('parseCountable', () => {
  it('money: keeps the "PKR " prefix, the commas and the 2 decimals', () => {
    expect(parseCountable('PKR 1,149.55')).toEqual({
      prefix: 'PKR ',
      end: 1149.55,
      suffix: '',
      decimals: 2,
      grouping: true,
    })
  })

  it('a percentage and a rating', () => {
    expect(parseCountable('92%')).toMatchObject({ prefix: '', end: 92, suffix: '%', decimals: 0 })
    expect(parseCountable('4.8')).toMatchObject({ end: 4.8, decimals: 1 })
  })

  it('a plain number from React stays without commas', () => {
    expect(parseCountable(12345)).toMatchObject({ end: 12345, grouping: false, decimals: 0 })
    expect(parseCountable('2026')).toMatchObject({ end: 2026, grouping: false })
  })

  it('values that are not ONE number are shown as they are', () => {
    for (const value of ['3/5', '2 / 4', '—', 'New', '', null, undefined, Number.NaN]) {
      expect(parseCountable(value)).toBeNull()
    }
  })
})
