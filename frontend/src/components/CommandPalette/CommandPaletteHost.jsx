// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { PALETTE_EVENT } from '../../utils/commandPalette'

// The palette's code (search, results, styles) is a separate chunk that the
// browser downloads the first time it is opened (or a few seconds after the
// dashboard loaded), so it does not slow the first page down.
const loadPalette = () => import('./CommandPalette')
const CommandPalette = lazy(loadPalette)

// UI round "professional tables": the always-mounted, tiny part of the Ctrl+K
// command palette (in DashboardLayout). It only listens:
//  - Ctrl+K (⌘K on a Mac) anywhere opens it, pressed again closes it
//  - the topbar's search button sends PALETTE_EVENT (utils/commandPalette.js)
// When it closes, the focus goes back to where it was (WAI-ARIA dialog rule).
export function CommandPaletteHost({ role }) {
  const [open, setOpen] = useState(false)
  const opener = useRef(null)
  const openRef = useRef(false)
  useEffect(() => {
    openRef.current = open
  })

  useEffect(() => {
    const show = () => {
      if (!openRef.current) opener.current = document.activeElement
      setOpen(true)
    }
    const onKey = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return
      if (event.key.toLowerCase() !== 'k') return
      event.preventDefault() // the browser's own Ctrl+K (search bar) is replaced
      if (openRef.current) setOpen(false)
      else show()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener(PALETTE_EVENT, show)
    const preload = setTimeout(() => loadPalette().catch(() => {}), 4000)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(PALETTE_EVENT, show)
      clearTimeout(preload)
    }
  }, [])

  const close = useCallback(() => {
    setOpen(false)
    const element = opener.current
    if (element?.isConnected && element !== document.body) element.focus({ preventScroll: true })
  }, [])

  if (!open) return null
  return (
    <Suspense fallback={null}>
      <CommandPalette role={role} onClose={close} />
    </Suspense>
  )
}
