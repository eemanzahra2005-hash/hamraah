// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect } from 'react'
import { TileLayer, useMap } from 'react-leaflet'
import { MAX_ZOOM, TILE_ATTRIBUTION, TILE_URL } from './mapSetup'

// Fix: maps. Small pieces every map shares (put them INSIDE <MapContainer>).

// The OpenStreetMap tile layer with its attribution. className lets the
// global dark-mode filter (maps.scss) darken ONLY the tiles.
export function MapTiles() {
  return <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} maxZoom={MAX_ZOOM} className="hm-map-tiles" />
}

// Fix: maps (no more grey tiles). Leaflet measures its box ONCE, when the
// map is created. If the box is hidden or has another size at that moment
// (a wizard step that is still sliding in, a tab, a modal that is opening,
// the sidebar collapsing), Leaflet loads tiles for the wrong size and the
// rest stays grey. map.invalidateSize() makes it measure again; we call it:
// - when the box changes size (ResizeObserver),
// - when the box becomes visible (IntersectionObserver: tabs, steps),
// - when a CSS transition/animation of a box AROUND the map ends (modal
//   fade-in, page slide, sidebar collapse),
// - on the app's own 'hm:layout' event (DashboardLayout sends it after the
//   sidebar has collapsed or expanded).
// requestAnimationFrame groups many calls into one per frame.
export function MapAutoResize() {
  const map = useMap()

  useEffect(() => {
    const container = map.getContainer()
    let frame = 0
    const refresh = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => map.invalidateSize({ pan: false }))
    }

    const resizeObserver = new ResizeObserver(refresh)
    resizeObserver.observe(container)
    const visibleObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) refresh()
    })
    visibleObserver.observe(container)

    // Only transitions of the map's own ancestors matter (not every button)
    const onAncestorAnimation = (event) => {
      if (event.target instanceof Node && event.target !== container && event.target.contains(container)) refresh()
    }
    document.addEventListener('transitionend', onAncestorAnimation, true)
    document.addEventListener('animationend', onAncestorAnimation, true)
    window.addEventListener('hm:layout', refresh)
    refresh() // once after the first paint

    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      visibleObserver.disconnect()
      document.removeEventListener('transitionend', onAncestorAnimation, true)
      document.removeEventListener('animationend', onAncestorAnimation, true)
      window.removeEventListener('hm:layout', refresh)
    }
  }, [map])

  return null
}
