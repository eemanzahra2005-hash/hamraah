// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useLocalStorage } from './useLocalStorage'

// Custom hook: is the dashboard sidebar collapsed to icons? (computers only;
// on phones the sidebar is a drawer). Saved in localStorage, so the choice
// survives a reload. The dashboard skeleton reads the same value, so the
// loading screen already has the right sidebar width (no jump).
//
//   const [collapsed, setCollapsed] = useSidebarCollapsed()
export function useSidebarCollapsed() {
  return useLocalStorage('hamraah.sidebarCollapsed', false)
}
