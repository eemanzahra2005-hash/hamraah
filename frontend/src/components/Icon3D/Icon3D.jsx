// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useRef } from 'react'
import { ICON_3D_URLS, icon3dName } from './icons3d'

// A number from the name (0-39), so every icon starts its float at a
// different moment and a row of cards does not bob up and down in step.
function floatOffset(name) {
  let sum = 0
  for (const char of name) sum = (sum * 31 + char.charCodeAt(0)) % 997
  return sum % 40
}

// The float only runs while the icon is on (or just next to) the screen.
// The landing page has 19 icons and most are far below the fold; when all of
// them floated from the first second, the extra GPU layers made the page load
// measurably slower (Lighthouse "total blocking time" went up). So ONE shared
// IntersectionObserver puts data-hm-in-view on an icon when it scrolls near,
// and the CSS only animates [data-hm-in-view] icons. A data attribute (not a
// class) because React rewrites className on a re-render but leaves an
// attribute it does not know about alone.
let viewObserver = null
function watchInView(element) {
  if (typeof IntersectionObserver === 'undefined') {
    element.setAttribute('data-hm-in-view', '') // old browser / tests: just float
    return () => {}
  }
  viewObserver ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) entry.target.toggleAttribute('data-hm-in-view', entry.isIntersecting)
    },
    { rootMargin: '48px 0px' }, // start a little before it is visible: no jump
  )
  viewObserver.observe(element)
  return () => viewObserver.unobserve(element)
}

// One 3D icon (Microsoft Fluent Emoji, see icons3d.js).
//   name:  a 3D icon name ("fuel", "users", "sos" ...)
//   size:  width = height in px. The <img> gets width/height attributes, so
//          the browser keeps the space free before the file arrives: no
//          layout shift.
//   alt:   "" (default) = decorative, a screen reader skips it (the text next
//          to it says what it is); give a text when the icon is the only
//          label.
//   float: gentle up-and-down float (off for small menu icons: a list of
//          moving icons is hard to read)
//   eager: load at once (sidebar); otherwise loading="lazy" = only when it
//          comes near the screen.
// The look (soft shadow under it, float, tilt + scale when its card is
// hovered) is plain CSS: .hm-icon3d in styles/_motion.scss.
export function Icon3D({ name, size = 40, alt = '', float = true, eager = false, className = '' }) {
  const ref = useRef(null)
  const src = ICON_3D_URLS[name]

  useEffect(() => {
    if (!float || !ref.current) return undefined
    return watchInView(ref.current)
  }, [float, src])

  if (!src) return null

  return (
    <span
      ref={ref}
      className={`hm-icon3d ${float ? 'hm-icon3d-float' : ''} ${className}`}
      style={{ '--hm-icon3d-size': `${size}px`, '--hm-icon3d-delay': `-${floatOffset(name) / 10}s` }}
    >
      <img
        src={src}
        width={size}
        height={size}
        alt={alt}
        aria-hidden={alt ? undefined : 'true'}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable="false"
      />
    </span>
  )
}

// For places that still receive a Bootstrap name ("bi-people-fill"): the 3D
// icon when the table in icons3d.js has one, otherwise the Bootstrap icon.
export function Icon3DOrBootstrap({ icon, size, float, eager, className = '' }) {
  const name = icon3dName(icon)
  if (name) return <Icon3D name={name} size={size} float={float} eager={eager} className={className} />
  return <i className={`bi ${icon} ${className}`} aria-hidden="true" />
}
