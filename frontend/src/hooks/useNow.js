// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useSyncExternalStore } from 'react'

// UI round "professional tables": "4 hours ago" must become "5 hours ago"
// while the page stays open. A table of 50 rows with one timer per row
// would run 50 timers; instead ONE shared clock ticks every 30 s and every
// <RelativeTime> reads it (an "external store" for useSyncExternalStore).
// The timer only runs while at least one component listens, and pauses
// while the tab is hidden (no work for a page nobody looks at).
const TICK_MS = 30_000
let now = Date.now()
let timer = null
const listeners = new Set()

function tick() {
  now = Date.now()
  for (const listener of listeners) listener()
}

function onVisibility() {
  if (document.visibilityState === 'visible') tick() // catch up at once after a break
}

function subscribe(listener) {
  listeners.add(listener)
  if (listeners.size === 1) {
    now = Date.now()
    timer = setInterval(() => document.visibilityState !== 'hidden' && tick(), TICK_MS)
    document.addEventListener('visibilitychange', onVisibility)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }
}

export function useNow() {
  return useSyncExternalStore(
    subscribe,
    () => now,
    () => now,
  )
}
