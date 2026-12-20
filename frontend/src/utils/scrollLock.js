// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// UI round "professional tables": stop the page behind a dialog from
// scrolling, also when dialogs are STACKED (a "Cancel this request?" box
// opened from inside the details drawer).
// Before, each dialog set body.style.overflow = 'hidden' and set it back to
// '' when it closed, so closing the inner box made the page scrollable
// although the drawer was still open. Now a COUNTER: the page is locked
// while at least one dialog holds the lock.
// The scrollbar's width is added as padding while it is hidden, so the
// page does not jump sideways when the scrollbar disappears.
let holders = 0

export function lockScroll() {
  holders += 1
  if (holders === 1) {
    const scrollbar = window.innerWidth - document.documentElement.clientWidth
    document.body.style.overflow = 'hidden'
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`
  }
  let released = false
  return () => {
    if (released) return
    released = true
    holders = Math.max(0, holders - 1)
    if (holders === 0) {
      document.body.style.overflow = ''
      document.body.style.paddingRight = ''
    }
  }
}
