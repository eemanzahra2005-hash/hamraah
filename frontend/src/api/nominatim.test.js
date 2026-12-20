// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetNominatimForTests, reverseGeocode, searchPlaces, shortAddress } from './nominatim'

// Fix: maps. The Nominatim client with a fake fetch: Pakistan-only search,
// one request a second, answers cached.
const REVERSE = {
  name: '',
  display_name: 'College Road, F-7/2, F-7, Islamabad, Islamabad Capital Territory, 44000, Pakistan',
  address: { road: 'College Road', neighbourhood: 'F-7/2', suburb: 'F-7', city: 'Islamabad' },
}
const ok = (data) => Promise.resolve({ ok: true, json: () => Promise.resolve(data) })

describe('api/nominatim', () => {
  beforeEach(() => {
    resetNominatimForTests()
    vi.useFakeTimers()
    globalThis.fetch = vi.fn(() => ok(REVERSE))
  })
  afterEach(() => {
    vi.useRealTimers()
    delete globalThis.fetch
  })

  it('shortAddress(): road, the most exact sector and the city, no repeats', () => {
    expect(shortAddress(REVERSE)).toBe('College Road, F-7/2, Islamabad')
    expect(
      shortAddress({ name: 'Faisal Mosque', address: { road: 'Faisal Avenue', suburb: 'E-8', city: 'Islamabad' } }),
    ).toBe('Faisal Mosque, Faisal Avenue, E-8, Islamabad')
    expect(shortAddress({ display_name: 'Somewhere, Pakistan', address: {} })).toBe('Somewhere, Pakistan')
  })

  it('reverse: asks for the point in English and caches it (~11 m share an answer)', async () => {
    await expect(reverseGeocode(33.72091, 73.05631)).resolves.toEqual({
      label: 'College Road, F-7/2, Islamabad',
      full: REVERSE.display_name,
    })
    const url = new URL(fetch.mock.calls[0][0])
    expect(url.origin).toBe('https://nominatim.openstreetmap.org')
    expect(url.pathname).toBe('/reverse')
    expect(url.searchParams.get('accept-language')).toBe('en')
    expect(url.searchParams.get('format')).toBe('jsonv2')

    await reverseGeocode(33.72093, 73.05629) // same 4 decimals: from the cache
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('search: Pakistan only, at most 6 results, mapped to { id, lat, lng, label }', async () => {
    fetch.mockImplementation(() =>
      ok([{ place_id: 7, lat: '33.7295', lon: '73.0372', name: 'Faisal Mosque', address: { city: 'Islamabad' } }]),
    )
    const places = await searchPlaces('Faisal Mosque')
    expect(places).toEqual([{ id: '7', lat: 33.7295, lng: 73.0372, label: 'Faisal Mosque, Islamabad', full: '' }])
    const url = new URL(fetch.mock.calls[0][0])
    expect(url.pathname).toBe('/search')
    expect(url.searchParams.get('countrycodes')).toBe('pk')
    expect(url.searchParams.get('limit')).toBe('6')
    expect(await searchPlaces(' a ')).toEqual([]) // too short: not even asked
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('usage policy: never more than one request a second', async () => {
    const first = reverseGeocode(33.7, 73.05)
    const second = reverseGeocode(33.6, 73.1) // another point, asked at once
    await vi.advanceTimersByTimeAsync(0)
    expect(fetch).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetch).toHaveBeenCalledTimes(1) // still waiting
    await vi.advanceTimersByTimeAsync(150)
    expect(fetch).toHaveBeenCalledTimes(2)
    await Promise.all([first, second])
  })

  it('a request cancelled while waiting in the queue is never sent', async () => {
    await reverseGeocode(33.7, 73.05)
    const controller = new AbortController()
    const waiting = reverseGeocode(33.6, 73.1, { signal: controller.signal })
    controller.abort()
    const check = expect(waiting).rejects.toMatchObject({ name: 'AbortError' })
    await vi.advanceTimersByTimeAsync(1200)
    await check
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('an HTTP error rejects (the hook shows a message)', async () => {
    fetch.mockImplementation(() => Promise.resolve({ ok: false, status: 429 }))
    await expect(reverseGeocode(33.71, 73.06)).rejects.toThrow('Nominatim 429')
  })
})
