// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Video backgrounds: the catalogue of clips in public/videos/ (served as static
// files, NOT bundled by Vite: a video must stream with Range requests, and a
// hashed import would put megabytes into the build graph for nothing).
//
// Every clip was cut to a seamless loop (the last second cross-fades into the
// first), graded to the navy/blue palette, stripped of audio and encoded twice:
// WebM (VP9, smaller, Chrome/Firefox/Edge) and MP4 (H.264, Safari and older
// browsers). The poster is the loop's first frame as WebP, so the switch from
// poster to video shows no jump. Sources and licences: public/videos/README.md.

const BASE = `${import.meta.env.BASE_URL}videos/`

// One encoded size of a clip: WebM first in the <video> (the browser takes the
// first type it can play), MP4 as the fallback
function clip(name, height) {
  return {
    webm: `${BASE}${name}-${height}.webm`,
    mp4: `${BASE}${name}-${height}.mp4`,
    poster: `${BASE}${name}-${height}-poster.webp`,
  }
}

export const VIDEOS = {
  // Landing hero: night city roads from a drone, light trails (11.5 s loop).
  // Desktop gets 1080p, phones get 720p (`mobile`).
  hero: { ...clip('hero', 1080), mobile: clip('hero', 720) },
  // Dashboard banners, 720p, 8-12 s loops
  admin: clip('admin', 720), // night highway light trails ("Platform overview")
  customer: clip('customer', 720), // a car driving down a curving road
  provider: clip('provider', 720), // a mechanic working under the bonnet
  partner: clip('partner', 720), // a fuel station at night (brand signs removed)
  // "How it works" modal: a placeholder until a real screen recording exists
  demo: clip('demo', 720),
}
