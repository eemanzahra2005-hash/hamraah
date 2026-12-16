// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useState } from 'react'

// Custom hook: like useState, but the value is also saved in localStorage
// (as JSON), so it survives a page reload. Used for the theme.
//
//   const [theme, setTheme] = useLocalStorage('hamraah.theme', 'light')
//
// initialValue may be a function (computed only once, like useState's lazy init).
export function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key)
      if (saved !== null) return JSON.parse(saved)
    } catch {
      // invalid JSON or storage blocked (private mode): use the default
    }
    return typeof initialValue === 'function' ? initialValue() : initialValue
  })

  // Write to localStorage whenever the value changes
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // storage full or blocked: the value still works for this visit
    }
  }, [key, value])

  // Another tab changed the same key: follow it (e.g. dark mode in tab 2)
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== key || event.newValue === null) return
      try {
        setValue(JSON.parse(event.newValue))
      } catch {
        // ignore values we cannot read
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key])

  const remove = useCallback(() => localStorage.removeItem(key), [key])

  return [value, setValue, remove]
}
