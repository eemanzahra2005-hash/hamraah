// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useId } from 'react'

// 3D icons + 3D logo: the Hamraah "H" mark as a LAYERED SVG that looks 3D.
// Painted bottom to top (later shapes cover earlier ones):
//   1. the side   - the same rounded square 4 units lower and darker: the
//                   thickness of the badge (its "depth")
//   2. the face   - navy, lit from the top-left (a radial gradient: lighter
//                   royal blue where the light hits, navy at the far corner)
//   3. the sheen  - a soft white gloss over the top of the face
//   4. the bevel  - a 2.5-unit rim, sky -> royal -> faint: a lit edge
//   5. the H      - first its shadow (dark, 2.5 units lower = depth), then
//                   the H itself in sky -> royal blue, then a thin white
//                   highlight on the top of the two bars (shine)
//   6. the dot    - a small shadow, then a white "pearl" (radial gradient)
// Only simple shapes and gradients, no filters or bitmaps: it stays crisp at
// every size, from the 16 px favicon to the 512 px app icon. The same drawing
// is in index.html (start-up screen), public/favicon.svg and public/logo.svg
// (source of the PWA icons).
//
// The class names let the loading screens animate it (.hm-logo-draw in
// styles/_motion.scss): the rim and the H draw themselves (pathLength="1"),
// the face fades in before, the shading (hm-draw-shade) after. Outside
// .hm-logo-draw the classes do nothing.
export function LogoMark({ className = '', size }) {
  // Unique ids per copy: the navbar and the footer both draw one, and two
  // equal ids in one page can make a hidden copy break the visible one
  const id = `hm-mark-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  return (
    <svg className={className} viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-side`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0A1A33" />
          <stop offset="1" stopColor="#040B18" />
        </linearGradient>
        <radialGradient id={`${id}-face`} cx="0.3" cy="0.2" r="0.9">
          <stop offset="0" stopColor="#1D4A9E" />
          <stop offset="0.55" stopColor="#11305F" />
          <stop offset="1" stopColor="#0B1F3A" />
        </radialGradient>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7DD3FC" />
          <stop offset="0.45" stopColor="#2563EB" stopOpacity="0.75" />
          <stop offset="1" stopColor="#0EA5E9" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id={`${id}-h`} gradientUnits="userSpaceOnUse" x1="20" y1="14" x2="44" y2="46">
          <stop offset="0" stopColor="#38BDF8" />
          <stop offset="0.5" stopColor="#0EA5E9" />
          <stop offset="1" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id={`${id}-shine`} gradientUnits="userSpaceOnUse" x1="0" y1="13" x2="0" y2="34">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.75" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${id}-dot`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#BFDBFE" />
        </radialGradient>
        <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="0.7" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="hm-draw-fill">
        <rect y="4" width="64" height="60" rx="16" fill={`url(#${id}-side)`} />
        <rect width="64" height="60" rx="16" fill={`url(#${id}-face)`} />
      </g>
      <path
        className="hm-draw-shade"
        d="M17 1.5h30A15.5 15.5 0 0 1 62.5 17v3.5C44 15 20 15 1.5 20.5V17A15.5 15.5 0 0 1 17 1.5z"
        fill={`url(#${id}-sheen)`}
      />
      <rect
        className="hm-draw-frame"
        x="1.25"
        y="1.25"
        width="61.5"
        height="57.5"
        rx="14.75"
        pathLength="1"
        fill="none"
        stroke={`url(#${id}-rim)`}
        strokeWidth="2.5"
      />
      <path
        className="hm-draw-shade"
        d="M20 17.5v30M44 17.5v30M20 32.5h24"
        fill="none"
        stroke="#071A45"
        strokeOpacity="0.85"
        strokeWidth="7.5"
        strokeLinecap="round"
      />
      <path
        className="hm-draw-h"
        d="M20 15v30M44 15v30M20 30h24"
        pathLength="1"
        fill="none"
        stroke={`url(#${id}-h)`}
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        className="hm-draw-shade"
        d="M19 14.5v13M43 14.5v13"
        fill="none"
        stroke={`url(#${id}-shine)`}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle className="hm-draw-shade" cx="32" cy="31.4" r="3.7" fill="#071A45" fillOpacity="0.6" />
      <circle className="hm-draw-dot" cx="32" cy="30" r="3.5" fill={`url(#${id}-dot)`} />
    </svg>
  )
}
