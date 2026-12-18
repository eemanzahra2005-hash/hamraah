// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef } from 'react'
import { severityOf } from '../../../config/warningLights'
import styles from './WarningLights.module.scss'

const LABEL_HEIGHT = 20
const NAVY = '#0B1F3A'

// Day 12: the photo with a <canvas> laid exactly on top of it. The boxes
// come from the backend in PHOTO pixels (e.g. 1600 x 1200), but the photo
// is shown smaller (e.g. 600 x 450), so every box is multiplied by
// shown size / real size. A ResizeObserver redraws when the photo changes
// size (window resized, phone turned).
// activeKey: the light whose card is hovered or focused; the other boxes fade.
export function DetectionCanvas({ src, alt, detections = [], image, activeKey = null, children }) {
  const imgRef = useRef(null)
  const canvasRef = useRef(null)

  const draw = useCallback(() => {
    const img = imgRef.current
    const canvas = canvasRef.current
    if (!img || !canvas || !img.naturalWidth) return
    const width = img.clientWidth
    const height = img.clientHeight
    // Sharp lines on high-density phone screens: draw at device pixels
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    const ctx = canvas.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)
    if (!image?.width || detections.length === 0) return

    const sx = width / image.width
    const sy = height / image.height
    ctx.font = '600 12px Inter, system-ui, sans-serif'
    ctx.lineWidth = 3
    const placed = [] // labels already drawn: a new one must not cover them
    for (const detection of detections) {
      const { colour } = severityOf(detection.severity)
      ctx.globalAlpha = activeKey && detection.key !== activeKey ? 0.3 : 1
      const x = detection.box.x1 * sx
      const y = detection.box.y1 * sy
      const w = (detection.box.x2 - detection.box.x1) * sx
      const h = (detection.box.y2 - detection.box.y1) * sy
      ctx.strokeStyle = colour
      ctx.strokeRect(x, y, w, h)

      // Label above the box; if that spot is outside the photo or covers
      // another label, below the box, then inside its top edge
      const label = `${detection.name} ${Math.round(detection.confidence * 100)}%`
      const labelWidth = ctx.measureText(label).width + 10
      const lx = Math.max(0, Math.min(x - 1.5, width - labelWidth))
      const free = (ly) =>
        ly >= 0 &&
        ly + LABEL_HEIGHT <= height &&
        !placed.some(
          (p) => lx < p.x + p.w && p.x < lx + labelWidth && ly < p.y + LABEL_HEIGHT && p.y < ly + LABEL_HEIGHT,
        )
      const spots = [y - LABEL_HEIGHT, y + h, y]
      const ly = spots.find(free) ?? Math.max(0, Math.min(spots[0], height - LABEL_HEIGHT))
      placed.push({ x: lx, y: ly, w: labelWidth })
      ctx.fillStyle = colour
      ctx.fillRect(lx, ly, labelWidth, LABEL_HEIGHT)
      // White text is too faint on yellow: navy text there (WCAG contrast)
      ctx.fillStyle = detection.severity === 'SERVICE_SOON' ? NAVY : '#fff'
      ctx.fillText(label, lx + 5, ly + 14)
    }
    ctx.globalAlpha = 1
  }, [detections, image, activeKey])

  useEffect(() => {
    draw()
  }, [draw])

  useEffect(() => {
    const img = imgRef.current
    if (!img || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => draw())
    observer.observe(img)
    return () => observer.disconnect()
  }, [draw])

  return (
    <figure className={styles.stage}>
      <img ref={imgRef} src={src} alt={alt} className={styles.photo} onLoad={draw} />
      {/* The boxes are a picture of the result cards: screen readers read the cards */}
      <canvas ref={canvasRef} className={styles.overlay} aria-hidden="true" />
      {children}
    </figure>
  )
}
