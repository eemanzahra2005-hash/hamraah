// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Day 13 (performance): a tiny Vite plugin that adds
//   <link rel="preload" as="font" href="/assets/inter-latin-wght-normal-<hash>.woff2" crossorigin>
// to the built index.html for the two fonts every page needs (Inter and
// Bootstrap Icons). Without it the browser only discovers a font after it
// has downloaded and parsed the CSS, so the font arrives late and the page
// is laid out twice. The file names have a hash (cache busting), which is
// why this happens in the build, where the real names are known.
// The URL is read from the built CSS exactly as written there (Bootstrap
// Icons adds "?<hash>"): a preload only helps if the URL is identical,
// otherwise the browser downloads the font twice.
function preloadFonts(patterns) {
  return {
    name: 'hamraah-preload-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const css = Object.values(ctx.bundle ?? {})
          .filter((file) => file.type === 'asset' && file.fileName.endsWith('.css'))
          .map((file) => String(file.source))
          .join('\n')
        const urls = [...css.matchAll(/url\(["']?([^"')]+\.woff2[^"')]*)["']?\)/g)].map((match) => match[1])
        const fonts = [...new Set(urls)].filter((url) => patterns.some((re) => re.test(url)))
        return fonts.map((href) => ({
          tag: 'link',
          // crossorigin is required for fonts, even from the same origin
          attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href, crossorigin: '' },
          injectTo: 'head-prepend',
        }))
      },
    },
  }
}

// Open Graph tags (the preview card WhatsApp/Facebook show for a link) need
// an ABSOLUTE image URL, so index.html writes __SITE_URL__ and this plugin
// fills in VITE_SITE_URL from .env (localhost until the app is deployed).
function siteUrl(url) {
  return {
    name: 'hamraah-site-url',
    transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', url.replace(/\/$/, '')),
  }
}

// Day 13 (PWA): vite-plugin-pwa writes the web app manifest and a Workbox
// service worker (sw.js) into dist/. The service worker:
// - PRECACHES the built JS/CSS/fonts/icons, so a second visit loads them
//   from the disk cache instead of the network (and the app can be installed)
// - pages (navigations) are NETWORK-FIRST: online you always get the newest
//   index.html; offline you get the last copy of that page, or offline.html
// - GET /api/service-types is NETWORK-FIRST too: the landing page can still
//   show the services and prices when the network is down
// registerType 'prompt' = a new version waits until the user clicks
// "Refresh" in the toast (PwaPrompts.jsx), so a form is never reloaded
// in the middle of typing.
const pwa = VitePWA({
  registerType: 'prompt',
  // PwaPrompts.jsx registers the service worker itself (useRegisterSW)
  injectRegister: false,
  manifest: {
    id: '/',
    name: 'Hamraah',
    short_name: 'Hamraah',
    description: 'AI road companion: fuel, tyre, battery, mechanic and towing help in Islamabad and Rawalpindi.',
    lang: 'en',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: '#0B1F3A',
    background_color: '#0B1F3A',
    categories: ['travel', 'navigation', 'utilities'],
    // Generated from public/logo.svg by "npm run generate-pwa-assets"
    icons: [
      { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
      { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
      // maskable = Android may crop it into a circle/squircle: the logo has
      // a safe margin of navy around it
      { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    // webp = the 3D icons (src/assets/icons3d, ~3 KB each), so they show offline too
    globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,woff2}'],
    // index.html is handled by the network-first rule below (never a stale
    // app after a deploy); og-image.png is only for link previews.
    // Video backgrounds: public/videos/ (clips + posters, ~22 MB) is never
    // precached: installing the app must not download megabytes of
    // decoration. Offline, the banners simply keep their CSS gradient.
    globIgnores: ['index.html', 'og-image.png', 'videos/**'],
    navigateFallback: null,
    cleanupOutdatedCaches: true,
    runtimeCaching: [
      {
        // Every page load / reload of the single-page app
        urlPattern: ({ request }) => request.mode === 'navigate',
        handler: 'NetworkFirst',
        options: {
          cacheName: 'hamraah-pages',
          networkTimeoutSeconds: 4,
          expiration: { maxEntries: 30 },
          // Never visited this page before and offline: show offline.html
          precacheFallback: { fallbackURL: 'offline.html' },
        },
      },
      {
        // The public list of services and prices (landing page, booking)
        urlPattern: ({ url }) => url.pathname.endsWith('/api/service-types'),
        method: 'GET',
        handler: 'NetworkFirst',
        options: {
          cacheName: 'hamraah-service-types',
          networkTimeoutSeconds: 4,
          expiration: { maxEntries: 5, maxAgeSeconds: 7 * 24 * 60 * 60 },
          cacheableResponse: { statuses: [200] },
        },
      },
    ],
  },
})

// Vite = the dev server (hot reload) and the production bundler.
// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')

  return {
    plugins: [
      react(),
      preloadFonts([/inter-latin-wght-normal-/, /bootstrap-icons-/]),
      siteUrl(env.VITE_SITE_URL || 'http://localhost:5173'),
      pwa,
    ],

    server: {
      // The backend allows CORS for exactly http://localhost:5173, so the
      // dev server must not silently move to 5174 when 5173 is busy.
      port: 5173,
      strictPort: true,
    },

    css: {
      // CSS Modules: class names in *.module.scss become unique
      // (e.g. "card" -> "_card_x7f2a"), so two components can both have a
      // .card class without clashing. camelCase lets us write styles.heroTitle.
      modules: { localsConvention: 'camelCaseOnly' },
      preprocessorOptions: {
        scss: {
          // Bootstrap 5.3 still uses Sass @import and old colour functions.
          // These warnings come from node_modules, not from our code.
          quietDeps: true,
          silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'if-function'],
        },
      },
    },
  }
})
