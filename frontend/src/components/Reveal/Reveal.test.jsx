// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Reveal } from './Reveal'

// UI animations: <Reveal> + the useInView hook.
// jsdom (the fake browser of the tests) has no IntersectionObserver, so a
// tiny fake one is installed: the test decides when the element "scrolls
// into view" by calling the callback itself.
function installFakeObserver() {
  const observer = { callback: null, observe: vi.fn(), disconnect: vi.fn() }
  window.IntersectionObserver = class FakeObserver {
    constructor(callback) {
      observer.callback = callback
    }
    observe = observer.observe
    disconnect = observer.disconnect
  }
  return observer
}

describe('Reveal (useInView)', () => {
  afterEach(() => {
    delete window.IntersectionObserver
  })

  it('stays hidden until the element is on screen, then gets is-visible once', () => {
    const observer = installFakeObserver()
    render(<Reveal as="section">Services</Reveal>)
    const section = screen.getByText('Services')

    expect(section.tagName).toBe('SECTION') // `as` keeps the semantic tag
    expect(section).toHaveClass('hm-reveal')
    expect(section).not.toHaveClass('is-visible')
    expect(observer.observe).toHaveBeenCalledWith(section)

    act(() => observer.callback([{ isIntersecting: true }]))
    expect(section).toHaveClass('is-visible')
    // once: after the first time the browser stops watching it
    expect(observer.disconnect).toHaveBeenCalled()
  })

  it('stagger puts .hm-stagger on the container and keeps extra props', () => {
    installFakeObserver()
    render(
      <Reveal className="row g-3" stagger aria-label="Numbers">
        <div>1</div>
        <div>2</div>
      </Reveal>,
    )
    const row = screen.getByLabelText('Numbers')
    expect(row).toHaveClass('hm-stagger', 'row', 'g-3')
    expect(row).not.toHaveClass('hm-reveal')
  })

  it('without IntersectionObserver (old browser) everything is shown at once', () => {
    render(<Reveal>Always visible</Reveal>)
    expect(screen.getByText('Always visible')).toHaveClass('is-visible')
  })
})
