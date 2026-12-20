// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { afterFirstPaint, SMALL_SCREEN, videoBlockReason } from './videoPolicy'
import styles from './VideoBackground.module.scss'

// The colour layer drawn over the video, so text on top stays readable
const TONES = {
  hero: styles.toneHero, // dark navy, darkest on the left (text side), plus a vignette
  banner: styles.toneBanner, // navy -> royal blue, like the old banner gradient
  none: '',
}

// Video backgrounds: ONE reusable component for every looping background clip
// (landing hero + the four dashboard banners). It fills its nearest positioned
// parent (position: absolute; inset: 0), so the parent only needs
// `position: relative; overflow: hidden`.
//
// How it loads (fast first paint, no layout shift):
// 1. The poster <img> is rendered at once. It is a small WebP of the loop's
//    first frame, so the page looks finished before any video byte arrives.
//    It is absolutely positioned, so it can never move the text (CLS 0).
// 2. Only after the page's load event AND an idle moment (afterFirstPaint) is
//    the <video> element created at all, so the video never competes with the
//    first paint or the app's own JavaScript and API calls.
// 3. The video starts invisible and fades in on its first 'playing' event; if
//    it never plays (autoplay refused, file missing) the poster simply stays.
// 4. It plays only while it is on screen (IntersectionObserver) and the tab is
//    visible (visibilitychange): no hidden video uses battery or data.
// Poster only, never a video: prefers-reduced-motion, data saver, slow or
// cellular networks (videoPolicy.js).
//
// Props: video (an entry of config/videos.js: { webm, mp4, poster, mobile? }),
// tone ('hero' | 'banner' | 'none'), priority (fetch the poster first: the
// hero poster is the landing page's Largest Contentful Paint), className.
export function VideoBackground({ video, tone = 'banner', priority = false, className = '' }) {
  const rootRef = useRef(null)
  const videoRef = useRef(null)
  const reducedMotion = useReducedMotion()
  // The size picked when the video may start (null = poster only)
  const [chosen, setChosen] = useState(null)
  const [playing, setPlaying] = useState(false)

  // Step 2: after the first paint, decide whether a video is allowed and
  // which size: phones get the 720p file when the clip has one
  useEffect(() => {
    if (reducedMotion) return undefined
    return afterFirstPaint(() => {
      if (videoBlockReason()) return
      const small = window.matchMedia?.(SMALL_SCREEN).matches
      setChosen(small && video.mobile ? video.mobile : video)
    })
  }, [video, reducedMotion])

  // Turning on "reduce motion" while a video plays removes it again (derived,
  // so no extra state or effect is needed)
  const showVideo = Boolean(chosen) && !reducedMotion

  // React sets `muted` only as a DOM property. Safari checks the ATTRIBUTE when
  // it decides about autoplay, so the ref also writes the attribute (and
  // defaultMuted) before the browser starts loading the file.
  const attachVideo = useCallback((element) => {
    videoRef.current = element
    if (!element) return
    element.muted = true
    element.defaultMuted = true
    element.setAttribute('muted', '')
    element.setAttribute('disableremoteplayback', '') // no "cast to TV" button on Android
  }, [])

  // Step 4: play only while on screen and while the tab is visible
  useEffect(() => {
    const element = videoRef.current
    const root = rootRef.current
    if (!showVideo || !element || !root) return undefined

    const hasObserver = typeof IntersectionObserver === 'function'
    let onScreen = !hasObserver // without the observer: assume visible
    const sync = () => {
      if (onScreen && !document.hidden) {
        // play() returns a promise that rejects when the browser refuses
        // autoplay (e.g. iOS Low Power Mode): the poster then just stays
        element.play()?.catch?.(() => {})
      } else {
        element.pause()
      }
    }
    const observer = hasObserver
      ? new IntersectionObserver(([entry]) => {
          onScreen = entry.isIntersecting
          sync()
        })
      : null
    observer?.observe(root) // the observer reports the first state at once
    if (!hasObserver) sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer?.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [showVideo, chosen])

  const state = showVideo ? (playing ? 'playing' : 'loading') : 'poster'

  return (
    <div ref={rootRef} className={`${styles.root} ${className}`} aria-hidden="true" data-video-state={state}>
      {/* Step 1: the poster. <picture> lets the browser pick the phone-sized
          poster itself (and match the <link rel="preload"> in index.html). */}
      <picture>
        {video.mobile && <source media={SMALL_SCREEN} srcSet={video.mobile.poster} type="image/webp" />}
        <img
          className={styles.poster}
          src={video.poster}
          alt=""
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          draggable="false"
        />
      </picture>

      {showVideo && (
        <video
          ref={attachVideo}
          className={`${styles.video} ${playing ? styles.videoOn : ''}`}
          poster={chosen.poster}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          tabIndex={-1}
          onPlaying={() => setPlaying(true)}
        >
          {/* The browser plays the first type it supports: WebM (VP9) is
              smaller, MP4 (H.264) is the fallback for Safari */}
          <source src={chosen.webm} type="video/webm" />
          <source src={chosen.mp4} type="video/mp4" />
        </video>
      )}

      {TONES[tone] && <span className={`${styles.overlay} ${TONES[tone]}`} />}
    </div>
  )
}
