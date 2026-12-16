// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Vite = the dev server (hot reload) and the production bundler.
// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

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
        silenceDeprecations: [
          'import',
          'global-builtin',
          'color-functions',
          'if-function',
        ],
      },
    },
  },
})
