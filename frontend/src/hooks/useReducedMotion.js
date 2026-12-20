// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useSyncExternalStore } from 'react'

// "Reduce motion" is a system setting (Windows: Settings > Accessibility >
// Visual effects > Animation effects; phones have one too). CSS reads it
// with @media (prefers-reduced-motion: reduce); JavaScript with matchMedia.
const QUERY = '(prefers-reduced-motion: reduce)'

// Plain function, for code outside React components (ThemeProvider's click
// handler, PageTransition). Old browsers and tests (jsdom) have no
// matchMedia: then we answer "no".
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.(QUERY).matches)
}

function subscribe(onChange) {
  const media = typeof window !== 'undefined' ? window.matchMedia?.(QUERY) : undefined
  media?.addEventListener?.('change', onChange)
  return () => media?.removeEventListener?.('change', onChange)
}

// Custom hook: true when the user asked for less motion.
// useSyncExternalStore = React's hook for reading a value that lives OUTSIDE
// React (here: a system setting). React re-renders the component when the
// setting changes while the page is open.
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, prefersReducedMotion, () => false)
}
