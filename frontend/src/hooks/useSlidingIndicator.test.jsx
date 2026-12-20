// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useSlidingIndicator } from './useSlidingIndicator'

function Menu() {
  const ref = useSlidingIndicator('/admin/receipts')
  return (
    <nav ref={ref} data-testid="nav">
      <ul>
        <li>
          <a href="/admin">Overview</a>
        </li>
        <li data-testid="li">
          <a href="/admin/receipts" aria-current="page" data-testid="link">
            Fuel receipts
          </a>
        </li>
      </ul>
    </nav>
  )
}

// jsdom does no layout (offsetTop is always 0), so the test describes the
// layout: for each data-testid, its offsetTop and which element is its
// offsetParent. Set BEFORE render, because the hook measures in useLayoutEffect.
const original = {
  offsetTop: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop'),
  offsetParent: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetParent'),
}
function fakeLayout(layout) {
  Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
    configurable: true,
    get() {
      return layout[this.dataset.testid]?.top ?? 0
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
    configurable: true,
    get() {
      const parent = layout[this.dataset.testid]?.parent
      return parent ? this.closest(parent) : null
    },
  })
}

describe('useSlidingIndicator', () => {
  afterEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'offsetTop', original.offsetTop)
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', original.offsetParent)
  })

  it('puts the pill on the active link', () => {
    // normal layout: the link is measured straight from the <nav>
    fakeLayout({ link: { top: 240, parent: 'nav' } })
    const { getByTestId } = render(<Menu />)
    expect(getByTestId('nav').style.getPropertyValue('--hm-indicator-y')).toBe('240px')
    expect(getByTestId('nav').style.getPropertyValue('--hm-indicator-opacity')).toBe('1')
  })

  it('still finds it while the menu items slide in (the <li> is the offset parent then)', () => {
    // during the slide-in the <li> has a transform: link.offsetTop = 0 from
    // its <li>, and the <li> is 240 px from the <nav>
    fakeLayout({ link: { top: 0, parent: 'li' }, li: { top: 240, parent: 'nav' } })
    const { getByTestId } = render(<Menu />)
    expect(getByTestId('nav').style.getPropertyValue('--hm-indicator-y')).toBe('240px')
  })
})
