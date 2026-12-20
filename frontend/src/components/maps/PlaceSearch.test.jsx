// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reverseGeocode, searchPlaces } from '../../api/nominatim'
import { useReverseGeocode } from '../../hooks/useReverseGeocode'
import { PlaceSearch } from './PlaceSearch'

// Fix: maps. The place search box and the debounced address lookup, with
// the Nominatim client mocked (no network in tests).
vi.mock('../../api/nominatim', () => ({ searchPlaces: vi.fn(), reverseGeocode: vi.fn() }))

const FAISAL = {
  id: '1',
  lat: 33.7295,
  lng: 73.0372,
  label: 'Faisal Mosque, Islamabad',
  full: 'Faisal Mosque, E-8, Islamabad',
}
const LAHORE = { id: '2', lat: 31.52, lng: 74.35, label: 'Faisal Town, Lahore', full: 'Faisal Town, Lahore, Punjab' }
const inTwinCities = (place) => place.lat > 33.4

describe('<PlaceSearch>', () => {
  it('searches on Enter (not while typing) and picks a result', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    searchPlaces.mockResolvedValue([FAISAL])
    render(<PlaceSearch onSelect={onSelect} />)

    await user.type(screen.getByRole('searchbox'), 'Faisal')
    expect(searchPlaces).not.toHaveBeenCalled() // Nominatim forbids search-as-you-type
    await user.keyboard('{Enter}')
    expect(searchPlaces).toHaveBeenCalledWith('Faisal', expect.objectContaining({ signal: expect.any(AbortSignal) }))

    await user.click(await screen.findByRole('button', { name: /Faisal Mosque, Islamabad/ }))
    expect(onSelect).toHaveBeenCalledWith(FAISAL)
    expect(screen.getByRole('searchbox')).toHaveValue('Faisal Mosque, Islamabad')
  })

  it('Enter does not submit the form around the map', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn((event) => event.preventDefault())
    searchPlaces.mockResolvedValue([])
    render(
      <form onSubmit={onSubmit}>
        <PlaceSearch onSelect={vi.fn()} />
      </form>,
    )
    await user.type(screen.getByRole('searchbox'), 'G-9{Enter}')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(await screen.findByText(/No place with that name/)).toBeInTheDocument()
  })

  it('a place outside the service area is shown but cannot be picked', async () => {
    const user = userEvent.setup()
    searchPlaces.mockResolvedValue([FAISAL, LAHORE])
    render(<PlaceSearch onSelect={vi.fn()} isAllowed={inTwinCities} />)
    await user.type(screen.getByRole('searchbox'), 'Faisal{Enter}')
    expect(await screen.findByRole('button', { name: /Faisal Town, Lahore/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Faisal Mosque/ })).toBeEnabled()
  })

  it('a failed search shows a message', async () => {
    const user = userEvent.setup()
    searchPlaces.mockRejectedValue(new Error('Nominatim 503'))
    render(<PlaceSearch onSelect={vi.fn()} />)
    await user.type(screen.getByRole('searchbox'), 'Centaurus')
    await user.click(screen.getByRole('button', { name: 'Search' }))
    expect(await screen.findByText(/not available right now/)).toBeInTheDocument()
  })
})

describe('useReverseGeocode', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('waits until the pin stops moving, then looks up only the last point', async () => {
    reverseGeocode.mockImplementation((lat) => Promise.resolve({ label: `address ${lat}`, full: '' }))
    const { result, rerender } = renderHook(({ point }) => useReverseGeocode(point, 800), {
      initialProps: { point: { lat: 33.7, lng: 73.05 } },
    })
    expect(result.current.loading).toBe(true)

    await act(() => vi.advanceTimersByTimeAsync(400))
    rerender({ point: { lat: 33.71, lng: 73.05 } }) // dragged on before 800 ms
    await act(() => vi.advanceTimersByTimeAsync(400))
    expect(reverseGeocode).not.toHaveBeenCalled()

    await act(() => vi.advanceTimersByTimeAsync(400))
    expect(reverseGeocode).toHaveBeenCalledTimes(1)
    expect(reverseGeocode.mock.calls[0][0]).toBe(33.71)
    expect(result.current).toEqual({ address: { label: 'address 33.71', full: '' }, error: null, loading: false })
  })

  it('no point: nothing to look up; a failure gives a message', async () => {
    const { result, rerender } = renderHook(({ point }) => useReverseGeocode(point, 800), {
      initialProps: { point: null },
    })
    expect(result.current.loading).toBe(false)

    reverseGeocode.mockRejectedValue(new Error('offline'))
    rerender({ point: { lat: 33.6, lng: 73.1 } })
    await act(() => vi.advanceTimersByTimeAsync(900))
    expect(result.current.error).toMatch(/could not be looked up/)
    expect(result.current.loading).toBe(false)
  })
})
