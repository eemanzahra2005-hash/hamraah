// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useDebounce } from './useDebounce'

// Day 11 (moved here from pages/admin/adminHooks.js in the UI round, now
// shared by the lists of all four portals).

// useUrlFilters(): the filters live in the URL (?status=PENDING&page=2),
// so a reload, the Back button or a shared link keeps them.
// update({ status: 'OPEN' }) sets/clears values and goes back to page 1
// (unless the change IS the page). The drawer's ?id= is left alone by a
// filter change only when it is part of the change.
export function useUrlFilters() {
  const [params, setParams] = useSearchParams()
  const get = useCallback((name, fallback = '') => params.get(name) ?? fallback, [params])
  const update = useCallback(
    (changes, { push = false, state } = {}) => {
      // functional update: two calls in the same tick (search box + a chip)
      // both see the other's change
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [name, value] of Object.entries(changes)) {
            if (value === '' || value === null || value === undefined) next.delete(name)
            else next.set(name, String(value))
          }
          if (!('page' in changes) && !('id' in changes)) next.delete('page')
          return next
        },
        { replace: !push, state },
      )
    },
    [setParams],
  )
  const page = Math.max(1, Number(params.get('page')) || 1)
  return { params, get, update, page }
}

// useSearchBox(get, update): a search input whose text reaches the URL
// (?q=) only after 400 ms without typing (DEBOUNCE: one API call per word,
// not per letter). `pushed` remembers the last value sent, so "Clear
// filters" is not undone by an old debounced value arriving late.
export function useSearchBox(get, update, name = 'q', delay = 400) {
  const query = get(name)
  const [text, setText] = useState(query)
  // UI round: the URL can also change from outside the box (the Ctrl+K
  // palette, the Back button, "Clear all"): the box follows it. This is
  // React's "adjust state when a prop changes" pattern, done during render.
  const [synced, setSynced] = useState(query)
  if (query !== synced) {
    setSynced(query)
    if (query !== text.trim()) setText(query)
  }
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
