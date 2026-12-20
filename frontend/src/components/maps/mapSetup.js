// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Fix: maps. The ONE place that loads Leaflet's CSS and our shared map
// settings. Every map component imports this file, never leaflet.css itself,
// so the CSS is bundled once (in the lazy map chunk, not in the first page
// load: Leaflet is only downloaded on pages that show a map).
import 'leaflet/dist/leaflet.css'
import './maps.scss'
import L from 'leaflet'

// OpenStreetMap's standard tiles: free, no API key. Their tile usage policy
// asks for the attribution below on the map, and the single host name
// (tile.openstreetmap.org; the old a./b./c. sub-domains are deprecated).
export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
export const MAX_ZOOM = 19 // the highest zoom OSM draws

// Where a map opens when we know nothing yet, and the fallback when the
// browser cannot tell where the user is: F-7 Markaz (Jinnah Super Market),
// the middle of Islamabad and easy to recognise.
export const F7_MARKAZ = { lat: 33.7209, lng: 73.0563 }
export const F7_MARKAZ_LABEL = 'F-7 Markaz, Islamabad'

// Brand colours for lines and circles drawn ON the map (never orange)
export const BRAND = { navy: '#0B1F3A', blue: '#2563EB', sky: '#0EA5E9', slate: '#94A3B8' }

// The Vite "missing marker image" bug: Leaflet's default marker looks for
// marker-icon.png relative to its CSS, and bundlers rename/move that file,
// so a plain <Marker> shows a broken image. Every Hamraah marker is an
// L.divIcon (HTML + CSS, no image file); this makes our pin the DEFAULT too,
// so even a marker without an icon prop can never show a broken image.
export const DEFAULT_PIN = L.divIcon({
  className: 'hm-map-pin',
  html: '<span></span>',
  iconSize: [30, 40],
  iconAnchor: [15, 38], // the tip of the pin sits on the point
  popupAnchor: [0, -34],
  tooltipAnchor: [0, -30],
})
L.Marker.prototype.options.icon = DEFAULT_PIN

export { L }
