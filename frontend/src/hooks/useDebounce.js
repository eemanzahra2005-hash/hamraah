// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useState } from 'react'

// Custom hook: returns `value`, but only after it has stopped changing for
// `delay` ms. Typing "Islamabad" in a search box then sends ONE request
// instead of nine (one per letter).
//
//   const debouncedSearch = useDebounce(search, 400)
//   useEffect(() => { fetchResults(debouncedSearch) }, [debouncedSearch])
export function useDebounce(value, delay = 400) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    // Every new value restarts the timer; the cleanup cancels the old one
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}
