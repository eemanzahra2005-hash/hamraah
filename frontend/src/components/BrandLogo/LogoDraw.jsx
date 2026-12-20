// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useId } from 'react'

// Logo + sidebar animations: the Hamraah mark DRAWING ITSELF, for the
// loading screens (PageLoader, the dashboard skeleton). The same SVG is
// copied into index.html for the start-up screen, so these class names are
// global ones from styles/_motion.scss (.hm-logo-draw).
//
// pathLength="1": the browser treats every line as 1 unit long, whatever its
// real length, so the same stroke-dasharray / stroke-dashoffset animation
// draws the frame and the "H" from start to end.
export function LogoDraw({ className = '' }) {
  const gradientId = `hm-draw-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  return (
    <svg className={`hm-logo-draw ${className}`} viewBox="0 0 64 64" width="72" height="72" aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2563EB" />
          <stop offset="1" stopColor="#0EA5E9" />
        </linearGradient>
      </defs>
      <rect className="hm-draw-fill" x="2" y="2" width="60" height="60" rx="15" fill="#0B1F3A" />
      <rect
        className="hm-draw-frame"
        x="2"
        y="2"
        width="60"
        height="60"
        rx="15"
        pathLength="1"
        fill="none"
        stroke={`url(#${gradientId})`}
        strokeWidth="2.5"
      />
      <path
        className="hm-draw-h"
        d="M20 16v32M44 16v32M20 32h24"
        pathLength="1"
        fill="none"
        stroke={`url(#${gradientId})`}
        strokeWidth="7"
        strokeLinecap="round"
      />
      <circle className="hm-draw-dot" cx="32" cy="32" r="3.5" fill="#fff" />
    </svg>
  )
}
