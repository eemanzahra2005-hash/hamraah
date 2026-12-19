// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useToast } from '../../hooks/useToast'

const ONE_HOUR = 60 * 60 * 1000

// Day 13 (PWA): registers the service worker (sw.js, written by
// vite-plugin-pwa at build time) and turns its events into toasts:
// - needRefresh: a new version was deployed and downloaded in the
//   background -> sticky "New version available" toast with a Refresh button
//   (registerType 'prompt': we never reload the page without asking)
// - offlineReady: the first install finished -> "works offline" info toast
// Renders nothing itself. In `npm run dev` there is no service worker, so
// this component does nothing there.
export function PwaPrompts() {
  const toast = useToast()

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    // A tab can stay open for days: ask the server for a new sw.js every hour
    onRegisteredSW(_url, registration) {
      if (registration) setInterval(() => registration.update(), ONE_HOUR)
    },
  })

  useEffect(() => {
    if (!needRefresh) return
    toast.showToast({
      variant: 'info',
      title: 'New version available',
      message: 'Hamraah has been updated. Refresh to use the new version.',
      duration: 0,
      // updateServiceWorker(true) activates the waiting worker and reloads
      action: { label: 'Refresh', icon: 'bi-arrow-clockwise', onClick: () => updateServiceWorker(true) },
    })
    setNeedRefresh(false)
  }, [needRefresh, setNeedRefresh, toast, updateServiceWorker])

  useEffect(() => {
    if (!offlineReady) return
    toast.info('Hamraah is saved on this device and opens faster next time.', 'Ready to work offline')
    setOfflineReady(false)
  }, [offlineReady, setOfflineReady, toast])

  return null
}
