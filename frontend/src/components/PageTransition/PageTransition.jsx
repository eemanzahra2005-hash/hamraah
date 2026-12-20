// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { prefersReducedMotion } from '../../hooks/useReducedMotion'

// Smooth change between pages: when the URL path changes, the new page
// fades in and slides up a little (@keyframes hm-route-in in _motion.scss).
//
// Why not <div key={pathname}>? A new key would DESTROY and rebuild every
// component inside on each click, so a portal's shared state (e.g. the
// provider's online switch and job offers in ProviderShell) would be lost.
// Here React keeps the components; only the CSS animation is restarted.
//
// The very first page load is not animated (the landing hero has its own
// entrance, and the first paint should be as fast as possible).
export function PageTransition({ children }) {
  const { pathname } = useLocation()
  const ref = useRef(null)
  // The path of the page on screen. Comparing paths (instead of a "first
  // render" flag) also stays correct when React StrictMode runs effects twice.
  const shownPath = useRef(pathname)

  // useLayoutEffect: before the browser paints the new page, so the user
  // never sees one frame of it at full opacity before the fade starts
  useLayoutEffect(() => {
    if (shownPath.current === pathname) return
    shownPath.current = pathname
    const element = ref.current
    if (!element || prefersReducedMotion()) return
    // Restarting a CSS animation: take the class away, make the browser
    // notice (reading offsetWidth forces a style update), add it again
    element.classList.remove('hm-route-enter')
    void element.offsetWidth
    element.classList.add('hm-route-enter')
  }, [pathname])

  return (
    <div ref={ref} className="hm-route">
      {children}
    </div>
  )
}
