// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { defineConfig, minimal2023Preset as preset } from '@vite-pwa/assets-generator/config'

// Day 13 (PWA): `npm run generate-pwa-assets` turns public/logo.svg into
// every icon an installed app needs (written to public/):
//   favicon.ico, pwa-64x64.png, pwa-192x192.png, pwa-512x512.png,
//   maskable-icon-512x512.png (Android crops it to a circle or a squircle,
//   so the logo gets padding on a full navy square) and
//   apple-touch-icon-180x180.png (iPhone home screen, no transparency).
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...preset,
    maskable: { ...preset.maskable, resizeOptions: { background: '#0B1F3A' } },
    apple: { ...preset.apple, resizeOptions: { background: '#0B1F3A' } },
  },
  images: ['public/logo.svg'],
})
