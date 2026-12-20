// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Video backgrounds: the poster comes first, the <video> only after an idle
// moment, it plays only on screen and in a visible tab, and slow networks,
// data saver and "reduce motion" keep the poster alone.
import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VIDEOS } from '../../config/videos'
import { VideoBackground } from './VideoBackground'
import { videoBlockReason } from './videoPolicy'

// ---- browser features jsdom does not have ----
let media = {} // media query -> matches
let observers = [] // every IntersectionObserver the component created

class FakeIntersectionObserver {
  constructor(callback) {
    this.callback = callback
    observers.push(this)
  }
  observe(element) {
    this.element = element
  }
  disconnect() {
    this.disconnected = true
  }
  // test helper: pretend the element scrolled in or out of view
  report(isIntersecting) {
    act(() => this.callback([{ isIntersecting, target: this.element }]))
  }
}

function setConnection(value) {
  Object.defineProperty(navigator, 'connection', { value, configurable: true })
}

function setHidden(hidden) {
  Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })
  act(() => document.dispatchEvent(new Event('visibilitychange')))
}

// Lets the idle callback (and React's update after it) run
async function idle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5))
  })
}

beforeEach(() => {
  media = {}
  observers = []
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query) => ({
      matches: Boolean(media[query]),
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })),
  )
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  vi.stubGlobal('requestIdleCallback', (callback) => setTimeout(callback, 0))
  vi.stubGlobal('cancelIdleCallback', (id) => clearTimeout(id))
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  setConnection(undefined)
})

afterEach(() => {
  vi.unstubAllGlobals()
  setConnection(undefined)
  Object.defineProperty(document, 'hidden', { value: false, configurable: true })
})

describe('VideoBackground', () => {
  it('shows the poster at once and adds the video only after an idle moment', async () => {
    const { container } = render(<VideoBackground video={VIDEOS.admin} />)
    const root = container.firstChild

    expect(root).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('img')).toHaveAttribute('src', '/videos/admin-720-poster.webp')
    expect(container.querySelector('video')).toBeNull() // not during the first paint
    expect(root).toHaveAttribute('data-video-state', 'poster')

    await idle()
    const video = container.querySelector('video')
    expect(video).not.toBeNull()
    expect(video.muted).toBe(true)
    expect(video).toHaveAttribute('muted')
    expect(video.loop).toBe(true)
    expect(video.autoplay).toBe(true)
    expect(video).toHaveAttribute('playsinline')
    // WebM first (smaller), MP4 as the fallback
    const sources = [...video.querySelectorAll('source')].map((source) => source.getAttribute('src'))
    expect(sources).toEqual(['/videos/admin-720.webm', '/videos/admin-720.mp4'])
    expect(root).toHaveAttribute('data-video-state', 'loading')
  })

  it('fades the video in on its first "playing" event', async () => {
    const { container } = render(<VideoBackground video={VIDEOS.customer} />)
    await idle()
    fireEvent.playing(container.querySelector('video'))
    expect(container.firstChild).toHaveAttribute('data-video-state', 'playing')
  })

  it('plays only while on screen and while the tab is visible', async () => {
    const { container } = render(<VideoBackground video={VIDEOS.partner} />)
    await idle()
    const video = container.querySelector('video')
    const observer = observers.at(-1)
    expect(observer.element).toBe(container.firstChild)

    observer.report(true)
    expect(video.play).toHaveBeenCalledTimes(1)

    observer.report(false) // scrolled away
    expect(video.pause).toHaveBeenCalledTimes(1)

    observer.report(true)
    expect(video.play).toHaveBeenCalledTimes(2)

    setHidden(true) // another tab / minimised
    expect(video.pause).toHaveBeenCalledTimes(2)

    setHidden(false)
    expect(video.play).toHaveBeenCalledTimes(3)
  })

  it('stops listening when it unmounts', async () => {
    const { container, unmount } = render(<VideoBackground video={VIDEOS.provider} />)
    await idle()
    const observer = observers.at(-1)
    expect(container.querySelector('video')).not.toBeNull()
    unmount()
    expect(observer.disconnected).toBe(true)
  })

  it('gives phones the 720p clip and bigger screens the 1080p clip', async () => {
    media['(max-width: 767.98px)'] = true
    const phone = render(<VideoBackground video={VIDEOS.hero} tone="hero" priority />)
    await idle()
    expect(phone.container.querySelector('source[type="video/mp4"]')).toHaveAttribute('src', '/videos/hero-720.mp4')
    // the poster <picture> offers the small poster for the same media query
    expect(phone.container.querySelector('picture source')).toHaveAttribute('srcset', '/videos/hero-720-poster.webp')
    expect(phone.container.querySelector('img')).toHaveAttribute('fetchpriority', 'high')
    phone.unmount()

    media['(max-width: 767.98px)'] = false
    const desktop = render(<VideoBackground video={VIDEOS.hero} tone="hero" />)
    await idle()
    expect(desktop.container.querySelector('source[type="video/webm"]')).toHaveAttribute(
      'src',
      '/videos/hero-1080.webm',
    )
  })

  it('keeps the poster alone when the person asked for less motion', async () => {
    media['(prefers-reduced-motion: reduce)'] = true
    const { container } = render(<VideoBackground video={VIDEOS.admin} />)
    await idle()
    expect(container.querySelector('video')).toBeNull()
    expect(container.querySelector('img')).not.toBeNull()
    expect(container.firstChild).toHaveAttribute('data-video-state', 'poster')
  })

  it.each([
    ['data saver', { saveData: true }],
    ['a 3G connection', { effectiveType: '3g' }],
    ['mobile data', { type: 'cellular', effectiveType: '4g' }],
  ])('keeps the poster alone on %s', async (_label, connection) => {
    setConnection(connection)
    const { container } = render(<VideoBackground video={VIDEOS.admin} />)
    await idle()
    expect(container.querySelector('video')).toBeNull()
  })
})

describe('videoBlockReason', () => {
  it('allows the video on a normal connection', () => {
    setConnection({ effectiveType: '4g', saveData: false })
    expect(videoBlockReason()).toBeNull()
  })

  it('names the reason when the poster must stay alone', () => {
    setConnection({ saveData: true })
    expect(videoBlockReason()).toBe('save-data')
    setConnection({ effectiveType: 'slow-2g' })
    expect(videoBlockReason()).toBe('slow-network')
    setConnection({ type: 'cellular' })
    expect(videoBlockReason()).toBe('mobile-data')
    setConnection(undefined)
    media['(prefers-reduced-motion: reduce)'] = true
    expect(videoBlockReason()).toBe('reduced-motion')
  })
})
