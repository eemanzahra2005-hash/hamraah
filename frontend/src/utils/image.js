// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { MAX_PHOTO_MB, PHOTO_TYPES } from '../config/warningLights'

// The model looks at 640 x 640 anyway: 1600 px is plenty for the preview
// and keeps a 12-megapixel phone photo (often 4-8 MB) far below 5 MB.
const MAX_SIDE = 1600
const JPEG_QUALITY = 0.9

// Day 12: make a dashboard photo ready for upload.
// - Big photos are shrunk in the browser with a <canvas> (fast upload on
//   mobile data, and the backend's 5 MB limit is never hit).
// - createImageBitmap(..., { imageOrientation: 'from-image' }) applies the
//   EXIF rotation, so the pixels we send are upright, like the preview.
// - A format the browser can decode but the server cannot (e.g. HEIC on
//   an iPhone in Safari) becomes a JPEG.
// Resolves to a File the backend accepts, or rejects with a friendly Error.
export async function preparePhoto(file) {
  if (!file) throw new Error('Choose a photo first.')

  let bitmap = null
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    // The browser cannot read it: send it as it is if the server can
    if (PHOTO_TYPES.includes(file.type) && file.size <= MAX_PHOTO_MB * 1024 * 1024) return file
    throw new Error('This file is not a photo we can read. Use a JPG, PNG or WEBP picture.')
  }

  try {
    const { width, height } = bitmap
    const small = Math.max(width, height) <= MAX_SIDE
    const fine = PHOTO_TYPES.includes(file.type) && file.size <= 1.5 * 1024 * 1024
    if (small && fine) return file // already good: no re-encoding

    const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY))
    if (!blob) throw new Error('The photo could not be prepared. Try another one.')
    if (blob.size > MAX_PHOTO_MB * 1024 * 1024) throw new Error(`The photo must be ${MAX_PHOTO_MB} MB or smaller.`)
    const name = (file.name || 'dashboard').replace(/\.[^.]+$/, '') + '.jpg'
    return new File([blob], name, { type: 'image/jpeg' })
  } finally {
    bitmap.close() // free the decoded pixels at once
  }
}
