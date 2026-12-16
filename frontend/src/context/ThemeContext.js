// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { createContext } from 'react'

// The theme "channel". ThemeProvider (ThemeProvider.jsx) puts
// { theme, isDark, toggleTheme, setTheme } into it; any component reads it
// with the useTheme() hook, without passing props through every level
// (Context API = no "prop drilling").
export const ThemeContext = createContext(null)
