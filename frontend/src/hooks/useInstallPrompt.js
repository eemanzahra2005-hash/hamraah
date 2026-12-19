// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useSyncExternalStore } from 'react'
import { installPrompt } from '../pwa/installPrompt'

// React view of pwa/installPrompt.js.
// useSyncExternalStore re-renders the component whenever the store changes
// (the browser offered installation, or the app was installed).
// Returns { canInstall, install }.
export function useInstallPrompt() {
  const canInstall = useSyncExternalStore(installPrompt.subscribe, installPrompt.canInstall, () => false)
  return { canInstall, install: installPrompt.prompt }
}
