// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 13: runs before every test file (vitest.config.js -> setupFiles).
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jest-dom adds readable matchers for the DOM, e.g.
//   expect(button).toBeDisabled(), expect(item).toHaveAttribute('aria-current', 'step')

// Unmount what a test rendered and forget saved tokens, so every test
// starts from an empty page and an empty localStorage
afterEach(() => {
  cleanup()
  localStorage.clear()
})
