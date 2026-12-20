// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// UI round "professional tables": how the Ctrl+K palette is opened from
// anywhere (the topbar's search button, a page's "Search" hint) without
// passing a function down through the components: a window event that
// CommandPaletteHost listens to. A plain module (not a component file), so
// React Fast Refresh is not affected.
export const PALETTE_EVENT = 'hm:command-palette'

export function openCommandPalette() {
  window.dispatchEvent(new Event(PALETTE_EVENT))
}

// The list page of each role where a request opens in the drawer (?id=)
export const REQUEST_LIST_PATH = {
  ADMIN: '/admin/requests',
  CUSTOMER: '/customer/requests',
  PROVIDER: '/provider/jobs',
  PARTNER: '/partner/jobs',
}

// "Ctrl" on Windows/Linux, "⌘" on a Mac (the key the shortcut really uses)
export const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform ?? '')
