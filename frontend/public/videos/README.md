<!-- Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C -->

# Background videos: sources and licences

Every clip here is free stock footage. It was re-cut into a seamless loop (the last
second cross-fades into the first), graded to the navy/blue palette (low saturation,
cool tint, no orange), stripped of audio and encoded as WebM (VP9) + MP4 (H.264,
`+faststart`). Each one has a WebP poster made from its first frame.

| File(s)                     | Used for                                          | Source clip                                                                                                                                                            | Licence                                                     |
| --------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `hero-1080.*`, `hero-720.*` | Landing hero (desktop 1080p, phones 720p), 11.5 s | [Aerial view of city traffic at night](https://mixkit.co/free-stock-video/aerial-view-of-city-traffic-at-night-11/) (Mixkit #11)                                       | [Mixkit Free License](https://mixkit.co/license/#videoFree) |
| `admin-720.*`               | Admin "Platform overview" banner, 9 s             | [Cars traveling at high speed on a highway at night](https://mixkit.co/free-stock-video/cars-traveling-at-high-speed-on-a-highway-at-night-34559/) (Mixkit #34559)     | [Mixkit Free License](https://mixkit.co/license/#videoFree) |
| `customer-720.*`            | Customer dashboard banner, 11 s                   | [Car driving down a curving road](https://mixkit.co/free-stock-video/car-driving-down-a-curving-road-7920/) (Mixkit #7920)                                             | [Mixkit Free License](https://mixkit.co/license/#videoFree) |
| `provider-720.*`            | Provider dashboard banner, 8 s                    | [Mechanic in overalls working under the hood of a car](https://mixkit.co/free-stock-video/mechanic-in-overalls-working-under-the-hood-of-a-car-13270/) (Mixkit #13270) | [Mixkit Free License](https://mixkit.co/license/#videoFree) |
| `partner-720.*`             | Partner dashboard banner, 11 s                    | [Bustling Nighttime Gas Station Scene](https://www.pexels.com/video/bustling-nighttime-gas-station-scene-29340027/) by David Pickup (Pexels #29340027)                 | [Pexels License](https://www.pexels.com/license/)           |
| `demo-720.*`                | "How it works" dialog: **placeholder**, 12 s      | [Driver in his car putting the map on his cell](https://mixkit.co/free-stock-video/driver-in-his-car-putting-the-map-on-his-cell-36173/) (Mixkit #36173)               | [Mixkit Free License](https://mixkit.co/license/#videoFree) |

Both licences allow free use in commercial and personal projects without attribution;
we credit the sources anyway. Neither allows re-selling or re-distributing the clips
as stand-alone stock footage.

**Partner clip:** the original shows a real fuel company's pole sign and canopy logo.
Both were removed (ffmpeg `delogo` boxes that follow the signs frame by frame), so the
banner does not look like an advert for, or an endorsement by, that brand. The Pexels
licence also forbids implying such an endorsement.

**Demo clip:** a stand-in until there is a screen recording of the real app. To replace
it, encode the recording as `demo-720.webm` + `demo-720.mp4` (1280×720, no audio
needed) and a `demo-720-poster.webp`, and keep the file names: no code change is needed.

Sizes (limits from the task): hero 1080p 2.1 MB WebM / 2.4 MB MP4 (limit 6 MB),
hero 720p 1.3 / 1.4 MB (limit 3 MB), banners 0.6–2.7 MB each (limit 3 MB).
