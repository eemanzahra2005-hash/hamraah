// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Day 13: Vitest = the test runner made for Vite projects (same config
// style and the same JSX transform, so no Babel or Jest setup is needed).
// A separate file from vite.config.js, so the tests do not load the PWA and
// font plugins, which only matter for the real build.
//
//   npm test           run every test once (as in CI)
//   npm run test:watch re-run the tests of a file when it changes
export default defineConfig({
  plugins: [react()],
  test: {
    // jsdom = a browser (document, window, localStorage) simulated in
    // Node.js, so React components can render without opening Chrome
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
    // Every vi.spyOn / vi.fn is reset between tests (no leaking mocks)
    restoreMocks: true,
  },
})
