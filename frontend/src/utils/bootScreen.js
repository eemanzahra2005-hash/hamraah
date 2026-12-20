// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// Logo + sidebar animations: the start-up screen in index.html (#hm-boot).
// It is plain HTML, painted before React loads. Once React has painted the
// app, this fades it out (.is-done = opacity transition in _motion.scss) and
// then removes it from the page, so it cannot cover anything or be read by a
// screen reader later. Safe to call more than once and in tests (no element).
export function hideBootScreen() {
  const boot = document.getElementById('hm-boot')
  if (!boot || boot.classList.contains('is-done')) return
  boot.classList.add('is-done')
  // 0.45 s fade (+ a little margin); with reduced motion it is gone at once
  window.setTimeout(() => boot.remove(), 600)
}
