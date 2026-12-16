// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useSyncExternalStore } from 'react'

// Custom hook: true when the browser is online, false when offline.
// A stranded driver may lose signal, so the app shows a banner instead of
// failing silently (see OfflineBanner).
//
// useSyncExternalStore is React's hook for reading a value that lives
// OUTSIDE React (here navigator.onLine): subscribe() tells React when it
// changes, getSnapshot() reads it.
function subscribe(callback) {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

const getSnapshot = () => navigator.onLine

export function useOnlineStatus() {
  return useSyncExternalStore(subscribe, getSnapshot, () => true)
}
