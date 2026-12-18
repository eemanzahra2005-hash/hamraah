// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 10: the browser's Notification API, for job offers that arrive while
// the provider is in another tab or app.
// Rules of the API: the PAGE may only ask for permission after a click
// (browsers block prompts that appear by themselves), and it may only show
// a notification once the user answered "Allow".

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window

// 'granted' | 'denied' | 'default' (= not asked yet) | 'unsupported'
export const notificationPermission = () => (notificationsSupported() ? Notification.permission : 'unsupported')

// Call from a click handler. Resolves to the new permission.
export async function askNotificationPermission() {
  if (!notificationsSupported()) return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

// Shows a system notification, ONLY if allowed (no permission = nothing
// happens: the in-page modal and toast still show the offer).
// tag: a second notification with the same tag replaces the first one.
// onClick: brings this tab to the front (e.g. to accept the offer).
export function showBrowserNotification(title, { body, tag, onClick } = {}) {
  if (notificationPermission() !== 'granted') return null
  try {
    const notification = new Notification(title, { body, tag, icon: '/favicon.svg', requireInteraction: true })
    notification.onclick = () => {
      window.focus()
      onClick?.()
      notification.close()
    }
    return notification
  } catch {
    return null // e.g. Android Chrome only allows notifications from a service worker
  }
}
