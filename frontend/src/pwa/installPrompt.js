// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// Day 13 (PWA): the "Install app" prompt.
// Chrome/Edge/Android fire a "beforeinstallprompt" event ONCE, very early,
// when the site is installable (manifest + service worker + HTTPS/localhost).
// If nobody catches it, it is gone. So this module listens from the first
// line of main.jsx, keeps the event, and lets React components subscribe
// (a tiny "external store" read with useSyncExternalStore, see useInstallPrompt).
// Safari has no such event: there the button simply never appears and the
// user installs with Share -> "Add to Home Screen".

let deferredPrompt = null
const listeners = new Set()

const notify = () => listeners.forEach((listener) => listener())

export const installPrompt = {
  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },

  // true while the browser has offered installation and we have not used it
  canInstall: () => deferredPrompt !== null,

  // Shows the browser's own install dialog.
  // Resolves to 'accepted', 'dismissed' or 'unavailable'.
  async prompt() {
    if (!deferredPrompt) return 'unavailable'
    const event = deferredPrompt
    // The event can only be used once
    deferredPrompt = null
    notify()
    await event.prompt()
    const { outcome } = await event.userChoice
    return outcome
  },
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Stop the browser's mini info-bar: we show our own button instead
    event.preventDefault()
    deferredPrompt = event
    notify()
  })

  // Installed (from our button or from the browser menu): hide the button
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    notify()
  })
}
