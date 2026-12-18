// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors'
import { useDebounce } from '../../hooks/useDebounce'

// Day 11: the two patterns every admin list repeats, written once.

// 1. useKeyedFetch(key, fetcher): loads data for a KEY (the filters + page).
//    - The answer is saved WITH its key: while the key on screen differs
//      from the newest one, the page is "loading" (no setState at the start
//      of the effect, so no extra render and no flicker).
//    - A new key ABORTS the older call (AbortController), so a slow answer
//      can never replace a newer list.
//    - `previous` keeps the last rows, shown dimmed while the next page loads.
//    - reload() asks again with the same filters (Try again, after a change).
export function useKeyedFetch(key, fetcher) {
  const [state, setState] = useState({ key: null, data: null, error: null })
  const [round, setRound] = useState(0)
  const fetcherRef = useRef(fetcher)
  useEffect(() => {
    fetcherRef.current = fetcher // always the newest function, without re-fetching
  })
  const fullKey = `${key}#${round}`

  useEffect(() => {
    const controller = new AbortController()
    fetcherRef
      .current(controller.signal)
      .then((data) => setState({ key: fullKey, data, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ key: fullKey, data: null, error: getErrorMessage(error) })
      })
    return () => controller.abort()
  }, [fullKey])

  const current = state.key === fullKey ? state : null
  const reload = useCallback(() => setRound((value) => value + 1), [])
  return {
    data: current?.data ?? null,
    previous: state.data,
    error: current?.error ?? null,
    loading: !current,
    reload,
  }
}

// 2. useUrlFilters(): the filters live in the URL (?status=PENDING&page=2),
//    so a reload, the Back button or a shared link keeps them.
//    update({ status: 'OPEN' }) sets/clears values and goes back to page 1
//    (unless the change IS the page).
export function useUrlFilters() {
  const [params, setParams] = useSearchParams()
  const get = useCallback((name, fallback = '') => params.get(name) ?? fallback, [params])
  const update = useCallback(
    (changes) => {
      const next = new URLSearchParams(params)
      for (const [name, value] of Object.entries(changes)) {
        if (value === '' || value === null || value === undefined) next.delete(name)
        else next.set(name, String(value))
      }
      if (!('page' in changes)) next.delete('page')
      setParams(next, { replace: true })
    },
    [params, setParams],
  )
  const page = Math.max(1, Number(params.get('page')) || 1)
  return { params, get, update, page }
}

// 3. useSearchBox(get, update): a search input whose text reaches the URL
//    (?q=) only after 400 ms without typing (DEBOUNCE: one API call per
//    word, not per letter). `pushed` remembers the last value sent, so
//    "Clear filters" is not undone by an old debounced value arriving late.
export function useSearchBox(get, update, name = 'q', delay = 400) {
  const query = get(name)
  const [text, setText] = useState(query)
  const debounced = useDebounce(text.trim(), delay)
  const pushed = useRef(debounced)
  useEffect(() => {
    if (debounced === pushed.current) return
    pushed.current = debounced
    update({ [name]: debounced })
  }, [debounced, name, update])
  const clear = useCallback(() => {
    pushed.current = ''
    setText('')
  }, [])
  return { text, setText, query, clear }
}
