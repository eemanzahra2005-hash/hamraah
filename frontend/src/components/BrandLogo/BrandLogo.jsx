// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useId } from 'react'
import { Link } from 'react-router-dom'
import styles from './BrandLogo.module.scss'

// The Hamraah mark (a road that forms an "H") + the word mark.
// tone="light" for navy backgrounds (navbar, sidebar), "auto" elsewhere.
export function BrandLogo({ to = '/', tone = 'auto', compact = false }) {
  // Unique gradient id per logo: the navbar and the footer both draw one,
  // and two equal ids in one page can make a hidden copy break the visible one
  const gradientId = `hm-logo-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  return (
    <Link to={to} className={`${styles.brand} ${tone === 'light' ? styles.light : ''}`} aria-label="Hamraah home">
      <svg className={styles.mark} viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2563EB" />
            <stop offset="1" stopColor="#0EA5E9" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="#0B1F3A" />
        <path d="M20 16v32M44 16v32M20 32h24" stroke={`url(#${gradientId})`} strokeWidth="7" strokeLinecap="round" />
        <circle cx="32" cy="32" r="3.5" fill="#fff" />
      </svg>
      {!compact && (
        <span className={styles.word}>
          Hamraah<span className={styles.dot}>.</span>
        </span>
      )}
    </Link>
  )
}
