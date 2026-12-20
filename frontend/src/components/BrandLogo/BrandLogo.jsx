// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useId } from 'react'
import { Link } from 'react-router-dom'
import styles from './BrandLogo.module.scss'

// The word mark, one <span> per letter so each letter can fade in on its own
const LETTERS = [...'Hamraah']

// The Hamraah mark (a road that forms an "H") + the word mark.
// tone="light" for navy backgrounds (navbar, sidebar), "auto" elsewhere.
// road: a moving dashed "road line" under the logo (landing, login).
//
// Logo + sidebar animations (all CSS, BrandLogo.module.scss):
// - a soft glowing ring behind the mark slowly pulses (::before)
// - a light shine crosses the mark every few seconds (.shine)
// - hover / keyboard focus: the mark tilts in 3D and grows a little
// - the letters appear one by one when the page opens (--i = letter number,
//   the CSS turns it into a delay), then the blue dot bounces now and then
// The link's aria-label is the name; the letters are aria-hidden, so a
// screen reader says "Hamraah home" and not "H, a, m, r...".
export function BrandLogo({ to = '/', tone = 'auto', compact = false, road = false }) {
  // Unique gradient id per logo: the navbar and the footer both draw one,
  // and two equal ids in one page can make a hidden copy break the visible one
  const gradientId = `hm-logo-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  return (
    <Link to={to} className={`${styles.brand} ${tone === 'light' ? styles.light : ''}`} aria-label="Hamraah home">
      <span className={styles.markWrap}>
        <span className={styles.markClip}>
          <svg className={styles.mark} viewBox="0 0 64 64" aria-hidden="true">
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#2563EB" />
                <stop offset="1" stopColor="#0EA5E9" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" rx="16" fill="#0B1F3A" />
            <path
              d="M20 16v32M44 16v32M20 32h24"
              stroke={`url(#${gradientId})`}
              strokeWidth="7"
              strokeLinecap="round"
            />
            <circle cx="32" cy="32" r="3.5" fill="#fff" />
          </svg>
          <span className={styles.shine} aria-hidden="true" />
        </span>
      </span>
      {!compact && (
        // hm-logo-word: a global hook, so the collapsed sidebar can fade it
        <span className={`hm-logo-word ${styles.word}`} aria-hidden="true">
          {LETTERS.map((letter, index) => (
            // The letters never move or change, so their position is a stable key
            <span key={`${letter}${index}`} className={styles.letter} style={{ '--i': index }}>
              {letter}
            </span>
          ))}
          <span className={styles.dot}>.</span>
        </span>
      )}
      {road && <span className={`hm-road ${styles.road}`} aria-hidden="true" />}
    </Link>
  )
}
