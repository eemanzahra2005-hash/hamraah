// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// UI round "professional tables": the thin progress bar at the top of the
// screen (components/TopProgress) shows while the app is waiting for data
// or a new page. This file is the tiny STORE behind it: a counter of the
// things in progress, outside React.
//
//   const done = progress.start()   // +1 (a request left, a page opened)
//   ...
//   done()                          // -1 (safe to call twice)
//
// The axios instance (api/axios.js) calls start() for every GET that is not
// marked `silent` (live refreshes are silent: a bar flashing every 30 s
// would be noise). TopProgress reads the counter with useSyncExternalStore
// (subscribe + getSnapshot), React's hook for a value that lives outside
// React, so only the bar re-renders, not the page.
//
// "The bar follows the user": a GET only counts when it starts at most
// 2 s after something the USER did (a click or tap, a key, Back/Forward)
// or after the page loaded. The many background polls of the app (the
// notification bell, offer re-checks, live tracking fallbacks) start on a
// timer, long after any input, so they never move the bar, without
// marking each of them silent by hand.
const INTENT_MS = 2000
let active = 0
let lastIntent = Date.now() // the page load itself is the first intent
const listeners = new Set()

function markIntent() {
  lastIntent = Date.now()
}

if (typeof window !== 'undefined') {
  // capture: seen before any component handles (or stops) the event;
  // passive: never delays scrolling or typing
  const options = { capture: true, passive: true }
  window.addEventListener('pointerdown', markIntent, options)
  window.addEventListener('keydown', markIntent, options)
  window.addEventListener('popstate', markIntent, options)
}

function emit() {
  for (const listener of listeners) listener()
}

export const progress = {
  start() {
    active += 1
    emit()
    let finished = false
    return () => {
      if (finished) return // done() twice must not go below zero
      finished = true
      active = Math.max(0, active - 1)
      emit()
    }
  },
  // A short pulse for a page change: the new page's own requests start in
  // its effects right after the render and keep the bar running
  pulse(ms = 220) {
    const done = progress.start()
    setTimeout(done, ms)
  },
  // Did the user just do something? (see "The bar follows the user")
  wanted: (now = Date.now()) => now - lastIntent <= INTENT_MS,
  markIntent,
  isBusy: () => active > 0,
  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}
