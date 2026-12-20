// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useKeyedFetch } from './useKeyedFetch'

// The list loader: a visible load first (not silent), then a SILENT refresh
// (a live socket event) that keeps the rows on screen and reports which
// rows are new.

describe('useKeyedFetch', () => {
  it('loads, then refreshes silently and reports before/after', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ data: [{ id: 'a' }] })
      .mockResolvedValueOnce({ data: [{ id: 'b' }, { id: 'a' }] })
    const { result } = renderHook(() => useKeyedFetch('requests|page1', fetcher))
    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(fetcher).toHaveBeenLastCalledWith(expect.any(AbortSignal), { silent: false })

    let change
    await act(async () => {
      change = await result.current.refresh()
    })
    expect(fetcher).toHaveBeenLastCalledWith(expect.any(AbortSignal), { silent: true })
    expect(change.before.data.map((row) => row.id)).toEqual(['a'])
    expect(change.after.data.map((row) => row.id)).toEqual(['b', 'a'])
    expect(result.current.loading).toBe(false) // no "loading" flash during a refresh
    expect(result.current.data.data).toHaveLength(2)
  })

  it('a refresh after a failed load tries again the normal way', async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: [] })
    const { result } = renderHook(() => useKeyedFetch('k', fetcher))
    await waitFor(() => expect(result.current.error).toBeTruthy()) // a readable message (api/errors.js)
    await act(async () => {
      await result.current.refresh()
    })
    await waitFor(() => expect(result.current.data).toEqual({ data: [] }))
    expect(fetcher).toHaveBeenLastCalledWith(expect.any(AbortSignal), { silent: false })
  })
})
