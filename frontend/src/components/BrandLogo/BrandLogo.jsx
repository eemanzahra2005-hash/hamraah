// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Link } from 'react-router-dom'
import styles from './BrandLogo.module.scss'
import { LogoMark } from './LogoMark'

// The word mark, one <span> per letter so each letter can fade in on its own
const LETTERS = [...'Hamraah']

// The Hamraah mark (a road that forms an "H", drawn in 3D by LogoMark.jsx)
// + the word mark.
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
  return (
    <Link to={to} className={`${styles.brand} ${tone === 'light' ? styles.light : ''}`} aria-label="Hamraah home">
      <span className={styles.markWrap}>
        <span className={styles.markClip}>
          <LogoMark className={styles.mark} />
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
