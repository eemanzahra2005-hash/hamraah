// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { Avatar } from '../Avatar/Avatar'
import { lockScroll } from '../../utils/scrollLock'
import styles from './Drawer.module.scss'

const EXIT_MS = 260 // = the slide-out animation in Drawer.module.scss
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Hidden controls (display: none, inside a closed <details>) cannot take
// the focus, so the trap skips them. checkVisibility() is the browser's
// own answer; where it does not exist (old browsers, tests) every control
// counts.
const isVisible = (element) => (typeof element.checkVisibility === 'function' ? element.checkVisibility() : true)

// UI round "professional tables": the details DRAWER that slides in from the
// right when a row is clicked, so the list stays where it was (no page
// change, no lost scroll position or filters). The URL holds ?id=, so a
// link to the drawer works, and Back closes it.
//
// Accessibility (WAI-ARIA dialog pattern):
//  - plain <div>s inside (no <aside>, <header>, <footer>): the drawer is
//    portaled to <body>, where a <header> would become a second "banner"
//    landmark next to the topbar (axe: landmark-no-duplicate-banner)
//  - role="dialog" + aria-modal="true", named by its title (aria-labelledby)
//  - the panel gets the focus when it opens; Tab and Shift+Tab stay inside
//    it (a "focus trap"); when it closes, the focus goes back to the row
//    link that opened it
//  - Escape closes it, unless another dialog is open ON TOP of it (the
//    "Cancel this request?" box): then Escape belongs to that one
//  - the page behind does not scroll (counted lock, utils/scrollLock.js)
// Motion: the panel slides in (transform) and the blurred backdrop fades
// in (opacity); on close both run backwards before the drawer unmounts.
// With reduced motion they simply appear and disappear.
//
// The drawer stays MOUNTED while it slides out: `mounted` follows `open`
// at once when opening (set during render: React's pattern for adjusting
// state to a prop) and EXIT_MS later when closing (a timer).
export function Drawer({ open, onClose, title, subtitle, media, badge, footer, children, size = 'md', label }) {
  const titleId = useId()
  const panelRef = useRef(null)
  const reduced = useReducedMotion()
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)

  // The newest onClose without re-running the effects below
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  useEffect(() => {
    if (open || !mounted) return undefined
    const timer = setTimeout(() => setMounted(false), reduced ? 0 : EXIT_MS)
    return () => clearTimeout(timer)
  }, [open, mounted, reduced])

  useEffect(() => {
    if (!open) return undefined
    const opener = document.activeElement
    const unlock = lockScroll()
    panelRef.current?.focus({ preventScroll: true })

    const onKey = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      const stacked = [...document.querySelectorAll('[aria-modal="true"]')].some(
        (dialog) => dialog !== panelRef.current,
      )
      if (stacked) return
      event.preventDefault()
      closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      unlock()
      // Back to the row link that opened the drawer (keyboard users go on
      // from where they were); not when the opener was the page itself
      if (opener && opener !== document.body && opener.isConnected) opener.focus?.({ preventScroll: true })
    }
  }, [open])

  // Focus trap: Tab on the last element goes to the first, and back.
  // A confirm box opened FROM the drawer is portaled to <body>, but React
  // still bubbles its key events through the drawer: those are its own.
  const onKeyDown = (event) => {
    if (event.key !== 'Tab' || !panelRef.current.contains(event.target)) return
    const items = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter(isVisible)
    if (items.length === 0) {
      event.preventDefault()
      return
    }
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (event.shiftKey && (active === first || active === panelRef.current)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  if (!mounted) return null

  return createPortal(
    <div className={styles.root} data-state={open ? 'open' : 'closing'}>
      <div className={styles.backdrop} onClick={() => closeRef.current()} aria-hidden="true" />
      <div
        ref={panelRef}
        className={`${styles.panel} ${styles[size] ?? ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={label ? undefined : titleId}
        aria-label={label}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <div className={styles.header}>
          {media && <div className={styles.media}>{media}</div>}
          <div className={styles.titles}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
          </div>
          {badge && <div className={styles.badge}>{badge}</div>}
          <button type="button" className={styles.close} onClick={() => closeRef.current()} aria-label="Close details">
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>
        <div className={styles.body}>{children}</div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

// A titled part of the drawer ("Timeline", "People", "Location")
export function DrawerSection({ title, icon, actions, children }) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h3 className={styles.sectionTitle}>
          {icon && <i className={`bi ${icon}`} aria-hidden="true" />} {title}
        </h3>
        {actions}
      </div>
      {children}
    </section>
  )
}

// Label / value pairs in two columns ("Price", "Vehicle"). Items with no
// value are left out, so a request without a provider has no empty line.
export function DrawerFacts({ items }) {
  const shown = items.filter((item) => item && item.value !== null && item.value !== undefined && item.value !== '')
  return (
    <dl className={styles.facts}>
      {shown.map((item) => (
        <div key={item.label} className={item.wide ? styles.factWide : undefined}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

// A person on the request: initials avatar, name, a line under it, and a
// call button when their phone may be shown to this viewer
export function DrawerPerson({ name, role, sub, phone, icon }) {
  return (
    <div className={styles.person}>
      <Avatar name={name} icon={icon} />
      <div className={styles.personText}>
        <div className={styles.personName}>{name}</div>
        <div className={styles.personSub}>
          {role}
          {sub && <> · {sub}</>}
        </div>
      </div>
      {phone && (
        <a href={`tel:${phone}`} className="btn btn-sm btn-outline-primary" aria-label={`Call ${name}`}>
          <i className="bi bi-telephone-fill" aria-hidden="true" />
        </a>
      )}
    </div>
  )
}
