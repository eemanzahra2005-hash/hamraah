// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useMemo } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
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

  const toggleTheme = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), [setTheme])

  // useMemo: the object only changes when the theme changes, so components
  // that use the context do not re-render on every parent render
  const value = useMemo(
    () => ({ theme, isDark: theme === 'dark', toggleTheme, setTheme }),
    [theme, toggleTheme, setTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
