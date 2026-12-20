// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { LogoMark } from './LogoMark'

// Logo + sidebar animations: the Hamraah mark DRAWING ITSELF, for the
// loading screens (PageLoader, the dashboard skeleton). The same SVG is
// copied into index.html for the start-up screen, so these class names are
// global ones from styles/_motion.scss (.hm-logo-draw).
//
// 3D icons + 3D logo: it is the 3D mark (LogoMark.jsx). The badge fades in,
// its rim and the "H" draw themselves, then the shading (depth of the H,
// gloss, highlight) fades in and the dot pops.
//
// pathLength="1" (in LogoMark): the browser treats every line as 1 unit
// long, whatever its real length, so the same stroke-dasharray /
// stroke-dashoffset animation draws the rim and the "H" from start to end.
export function LogoDraw({ className = '' }) {
  return <LogoMark className={`hm-logo-draw ${className}`} size={72} />
}
