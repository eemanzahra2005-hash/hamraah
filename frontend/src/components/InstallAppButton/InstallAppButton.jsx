// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useInstallPrompt } from '../../hooks/useInstallPrompt'
import { useToast } from '../../hooks/useToast'
import styles from './InstallAppButton.module.scss'

// Day 13 (PWA): "Install app" button.
// It renders NOTHING until the browser says the app can be installed
// (beforeinstallprompt, see pwa/installPrompt.js), and disappears again
// once it is installed, so users never see a button that does nothing.
// compact = icon only (the dashboard top bar; the text stays for screen
// readers); tone="light" = for the navy navbar of the public pages.
export function InstallAppButton({ compact = false, tone = 'auto' }) {
  const { canInstall, install } = useInstallPrompt()
  const toast = useToast()

  if (!canInstall) return null

  const onClick = async () => {
    const outcome = await install()
    if (outcome === 'accepted') toast.success('Open Hamraah from your home screen or app list.', 'App installed')
  }

  const toneClass = tone === 'light' ? styles.light : ''

  return (
    <button
      type="button"
      className={`${compact ? styles.compact : `btn btn-sm ${styles.full}`} ${toneClass}`}
      onClick={onClick}
      title="Install Hamraah on this device"
    >
      <i className={`bi bi-download ${compact ? '' : 'me-1'}`} aria-hidden="true" />
      <span className={compact ? 'visually-hidden' : undefined}>Install app</span>
    </button>
  )
}
