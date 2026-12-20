// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../api/errors'

// Day 11 (moved here from pages/admin/adminHooks.js in the UI round
// "professional tables", because every portal's lists use it now).
//
// useKeyedFetch(key, fetcher): loads data for a KEY (the filters + page).
//  - The answer is saved WITH its key: while the key on screen differs from
//    the newest one, the page is "loading" (no setState at the start of the
//    effect, so no extra render and no flicker).
//  - A new key ABORTS the older call (AbortController), so a slow answer can
//    never replace a newer list.
//  - `previous` keeps the last rows, shown dimmed while the next page loads.
//  - reload() asks again with the same filters (Try again, after a change):
//    the list dims and the top progress bar runs.
//  - UI round: refresh() asks again SILENTLY (a live socket event, a poll):
//    no dimming, no progress bar ({ silent: true } reaches axios), the rows
//    stay until the new ones arrive. It resolves with { before, after } so
//    the caller can see which rows are new (the "fresh" flash).
// fetcher(signal, { silent }) must return a Promise.
export function useKeyedFetch(key, fetcher) {
  const [state, setState] = useState({ key: null, data: null, error: null })
  const [round, setRound] = useState(0)
  const fetcherRef = useRef(fetcher)
  useEffect(() => {
    fetcherRef.current = fetcher // always the newest function, without re-fetching
  })
  const fullKey = `${key}#${round}`
  // The key and data on screen, readable from refresh() without re-creating it
  const latest = useRef({ fullKey, state })
  useEffect(() => {
    latest.current = { fullKey, state }
  })
  const quiet = useRef(null) // the AbortController of a running refresh()

  useEffect(() => {
    const controller = new AbortController()
    fetcherRef
      .current(controller.signal, { silent: false })
      .then((data) => setState({ key: fullKey, data, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ key: fullKey, data: null, error: getErrorMessage(error) })
      })
    return () => controller.abort()
  }, [fullKey])

  // Leaving the page stops a silent refresh that is still running
  useEffect(() => () => quiet.current?.abort(), [])

  const refresh = useCallback(async () => {
    const { fullKey: forKey, state: shown } = latest.current
    // The last load FAILED: a quiet refresh cannot fix that, so try again
    // the normal way (the error message stays until the answer comes)
    if (shown.key === forKey && shown.error) {
      setRound((value) => value + 1)
      return null
    }
    if (shown.key !== forKey || !shown.data) return null // still loading: the visible fetch will bring news
    quiet.current?.abort() // two events in a row: only the newest refresh counts
    const controller = new AbortController()
    quiet.current = controller
    try {
      const data = await fetcherRef.current(controller.signal, { silent: true })
      // The filters may have changed meanwhile: an answer for an old key is dropped
      if (controller.signal.aborted || latest.current.fullKey !== forKey) return null
      setState({ key: forKey, data, error: null })
      return { before: shown.data, after: data }
    } catch {
      return null // a failed background refresh keeps the rows on screen
    }
  }, [])

  const current = state.key === fullKey ? state : null
  const reload = useCallback(() => setRound((value) => value + 1), [])
  return {
    data: current?.data ?? null,
    previous: state.data,
    error: current?.error ?? null,
    loading: !current,
    // the key of the rows on screen (new or previous): the table remounts
    // its rows when it changes (the page/filter "crossfade")
    shownKey: state.key,
    reload,
    refresh,
  }
}
