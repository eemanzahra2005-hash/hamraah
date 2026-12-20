// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useSyncExternalStore } from 'react'

// UI round "professional tables": const isPhone = useMediaQuery('(max-width: 767.98px)')
// The lists show a TABLE on computers and CARDS on phones. Rendering only
// the one that is needed (instead of both, one hidden with CSS) keeps the
// page half as big. matchMedia is a browser API that answers a CSS media
// query from JavaScript and fires "change" when the answer changes (window
// resized, phone rotated); useSyncExternalStore re-renders on that event.
// Tests (jsdom) have no matchMedia: the answer is then "no".
export function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      const media = window.matchMedia?.(query)
      media?.addEventListener?.('change', onChange)
      return () => media?.removeEventListener?.('change', onChange)
    },
    [query],
  )
  const read = () => Boolean(window.matchMedia?.(query).matches)
  return useSyncExternalStore(subscribe, read, () => false)
}
