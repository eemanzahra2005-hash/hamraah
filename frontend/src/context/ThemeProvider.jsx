// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { flushSync } from 'react-dom'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { prefersReducedMotion } from '../hooks/useReducedMotion'
import { ThemeContext } from './ThemeContext'

// First visit: follow the operating system (prefers-color-scheme)
const systemTheme = () => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')

// Light / dark theme for the whole app.
// Bootstrap 5.3 switches all its colours with ONE attribute:
// <html data-bs-theme="dark">. Our own CSS variables (main.scss) follow
// the same attribute, so this provider only has to set it.
// The choice is saved in localStorage (same key that index.html reads
// before React starts, to avoid a white flash).
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useLocalStorage('hamraah.theme', systemTheme)

  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  }, [theme])

  // The newest theme in a ref, so toggleTheme stays the same function
  const themeRef = useRef(theme)
  useEffect(() => {
    themeRef.current = theme
  })

  // UI animations: a smooth switch. document.startViewTransition() takes a
  // picture of the page, lets us change the theme, then cross-fades from the
  // old picture to the new page (timing in _motion.scss). Every colour
  // changes at once with only an opacity animation, instead of hundreds of
  // elements each animating their colours.
  // flushSync makes React update the DOM INSIDE the callback, so the "after"
  // picture really shows the new theme. Browsers without the API, or users
  // who prefer less motion, get the instant switch.
  const toggleTheme = useCallback(() => {
    const next = themeRef.current === 'dark' ? 'light' : 'dark'
    const apply = () => {
      document.documentElement.setAttribute('data-bs-theme', next)
      flushSync(() => setTheme(next))
    }
    if (!document.startViewTransition || prefersReducedMotion()) {
      apply()
      return
    }
    document.startViewTransition(apply)
  }, [setTheme])

  // useMemo: the object only changes when the theme changes, so components
  // that use the context do not re-render on every parent render
  const value = useMemo(
    () => ({ theme, isDark: theme === 'dark', toggleTheme, setTheme }),
    [theme, toggleTheme, setTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
