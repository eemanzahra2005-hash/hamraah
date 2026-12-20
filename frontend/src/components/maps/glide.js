// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Fix: maps. Used by the tracking map (provider marker) and the admin live map.

// Smooth marker movement: slide a Leaflet marker from one point to another
// with requestAnimationFrame (linear, `ms` long) instead of jumping. Leaflet
// draws each frame from lat/lng, so zooming during the slide is fine.
// Returns a cancel function (call it when a newer point arrives; the next
// slide then starts from where the marker is now, so it never jumps back).
export function glideMarker(marker, from, to, ms, onFrame) {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  // A big jump (> ~5 km, e.g. the first real GPS fix) or "reduce motion":
  // no slide, just move it
  const far = Math.abs(to.lat - from.lat) + Math.abs(to.lng - from.lng) > 0.05
  if (reduce || far || ms <= 0) {
    marker.setLatLng([to.lat, to.lng])
    onFrame?.(to)
    return () => {}
  }
  const started = performance.now()
  let frame = 0
  const step = (now) => {
    const t = Math.min(1, (now - started) / ms)
    const point = { lat: from.lat + (to.lat - from.lat) * t, lng: from.lng + (to.lng - from.lng) * t }
    marker.setLatLng([point.lat, point.lng])
    onFrame?.(point)
    if (t < 1) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
  return () => cancelAnimationFrame(frame)
}
