// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useContext } from 'react'
import { ThemeContext } from '../context/ThemeContext'

// const { theme, isDark, toggleTheme } = useTheme()
export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider>')
  return context
}
