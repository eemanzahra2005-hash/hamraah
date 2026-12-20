// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { hideBootScreen } from '../../utils/bootScreen'
import { BrandLogo } from './BrandLogo'

// Logo + sidebar animations: the letter-by-letter word mark must not break
// the logo's name for screen readers, and the start-up screen must go away
describe('BrandLogo', () => {
  it('is one link named "Hamraah home"; the animated letters are hidden from screen readers', () => {
    const { container } = render(
      <MemoryRouter>
        <BrandLogo />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Hamraah home' })).toHaveAttribute('href', '/')
    const word = container.querySelector('.hm-logo-word')
    expect(word).toHaveAttribute('aria-hidden', 'true')
    expect(word.textContent).toBe('Hamraah.') // 7 letters + the dot, one <span> each
    expect(word.children).toHaveLength(8)
  })

  it('road adds the moving road line; compact shows only the mark', () => {
    const { container } = render(
      <MemoryRouter>
        <BrandLogo road compact />
      </MemoryRouter>,
    )
    expect(container.querySelector('.hm-road')).not.toBeNull()
    expect(container.querySelector('.hm-logo-word')).toBeNull()
  })
})

describe('hideBootScreen', () => {
  afterEach(() => document.getElementById('hm-boot')?.remove())

  it('fades the start-up screen out (.is-done), then removes it', async () => {
    document.body.insertAdjacentHTML('afterbegin', '<div id="hm-boot"></div>')
    hideBootScreen()
    expect(document.getElementById('hm-boot')).toHaveClass('is-done')
    await new Promise((resolve) => setTimeout(resolve, 650))
    expect(document.getElementById('hm-boot')).toBeNull()
  })

  it('does nothing when there is no start-up screen (tests, second call)', () => {
    expect(() => hideBootScreen()).not.toThrow()
  })
})
