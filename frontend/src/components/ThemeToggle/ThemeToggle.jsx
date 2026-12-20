// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useTheme } from '../../hooks/useTheme'
import styles from './ThemeToggle.module.scss'

// Sun / moon button that switches light and dark mode (ThemeContext).
// tone="light" for navy backgrounds.
export function ThemeToggle({ tone = 'auto' }) {
  const { isDark, toggleTheme } = useTheme()
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode'

  return (
    <button
      type="button"
      className={`${styles.toggle} ${tone === 'light' ? styles.light : ''}`}
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    >
      {/* key: React re-creates the icon on change, so the spin animation replays.
          Logo + sidebar animations: the moon turns in one way, the sun the other */}
      <i
        key={isDark ? 'moon' : 'sun'}
        className={`bi ${isDark ? 'bi-moon-stars-fill' : 'bi-sun-fill'} ${styles.icon} ${isDark ? styles.moon : styles.sun}`}
        aria-hidden="true"
      />
    </button>
  )
}
