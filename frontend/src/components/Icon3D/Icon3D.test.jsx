// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProgressSteps } from '../ProgressSteps/ProgressSteps'
import { StatCard } from '../StatCard/StatCard'
import { Icon3D, Icon3DOrBootstrap } from './Icon3D'
import { FROM_BOOTSTRAP, ICON_3D_URLS, icon3dName } from './icons3d'

describe('3D icons', () => {
  it('finds the icon files in src/assets/icons3d', () => {
    expect(Object.keys(ICON_3D_URLS).length).toBeGreaterThanOrEqual(40)
    expect(ICON_3D_URLS.fuel).toMatch(/fuel.*\.webp/)
  })

  it('every Bootstrap name in the table points to an icon that exists (no typos)', () => {
    const missing = Object.entries(FROM_BOOTSTRAP).filter(([, name]) => !ICON_3D_URLS[name])
    expect(missing).toEqual([])
  })

  it('turns meaningful Bootstrap names into 3D ones and keeps tiny UI icons flat', () => {
    expect(icon3dName('users')).toBe('users')
    expect(icon3dName('bi-people-fill')).toBe('users')
    expect(icon3dName('bi-wifi-off')).toBe('plug')
    // close, arrows, chevrons stay Bootstrap Icons
    expect(icon3dName('bi-x-lg')).toBeNull()
    expect(icon3dName('bi-arrow-right')).toBeNull()
    expect(icon3dName(undefined)).toBeNull()
  })

  it('has a fixed size (no layout shift), is decorative and lazy by default', () => {
    const { container } = render(<Icon3D name="sos" size={40} />)
    const img = container.querySelector('img')
    expect(img).toHaveAttribute('width', '40')
    expect(img).toHaveAttribute('height', '40')
    expect(img).toHaveAttribute('alt', '')
    expect(img).toHaveAttribute('aria-hidden', 'true')
    expect(img).toHaveAttribute('loading', 'lazy')
    expect(container.firstChild).toHaveClass('hm-icon3d', 'hm-icon3d-float')
    expect(container.firstChild.style.getPropertyValue('--hm-icon3d-size')).toBe('40px')
    // jsdom has no IntersectionObserver: then the icon simply floats
    expect(container.firstChild).toHaveAttribute('data-hm-in-view')
  })

  it('floats only while it is near the screen (one shared observer)', () => {
    const watched = []
    let report = null
    window.IntersectionObserver = class FakeObserver {
      constructor(callback) {
        report = callback
      }
      observe(element) {
        watched.push(element)
      }
      unobserve(element) {
        watched.splice(watched.indexOf(element), 1)
      }
    }
    try {
      const { container, unmount } = render(
        <>
          <Icon3D name="fuel" />
          <Icon3D name="wheel" />
        </>,
      )
      const [fuel, wheel] = container.querySelectorAll('.hm-icon3d')
      expect(watched).toEqual([fuel, wheel])
      expect(fuel).not.toHaveAttribute('data-hm-in-view') // far below the fold: still

      report([{ target: fuel, isIntersecting: true }])
      expect(fuel).toHaveAttribute('data-hm-in-view')
      report([{ target: fuel, isIntersecting: false }])
      expect(fuel).not.toHaveAttribute('data-hm-in-view')

      unmount()
      expect(watched).toEqual([]) // stops watching when the icon goes away
    } finally {
      delete window.IntersectionObserver
    }
  })

  it('can carry its own text, load at once and stand still', () => {
    render(<Icon3D name="trophy" size={22} alt="Leaderboard" eager float={false} />)
    const img = screen.getByRole('img', { name: 'Leaderboard' })
    expect(img).toHaveAttribute('loading', 'eager')
    expect(img.parentElement).not.toHaveClass('hm-icon3d-float')
  })

  it('renders nothing for an unknown name, a Bootstrap icon when there is no 3D one', () => {
    const { container } = render(<Icon3D name="nope" />)
    expect(container).toBeEmptyDOMElement()
    const flat = render(<Icon3DOrBootstrap icon="bi-x-lg" />)
    expect(flat.container.querySelector('i.bi.bi-x-lg')).toBeInTheDocument()
    const deep = render(<Icon3DOrBootstrap icon="bi-trophy-fill" />)
    expect(deep.container.querySelector('.hm-icon3d img')).toBeInTheDocument()
  })

  it('StatCard shows the 3D icon in the same 40 px slot', () => {
    const { container } = render(<StatCard icon="users" label="Users" value="12" />)
    expect(container.querySelector('.hm-icon3d img')).toHaveAttribute('width', '40')
    expect(container.querySelector('i.bi')).toBeNull()
    // a CSS Module class with a digit (icon3d) became icon3D and the class was 'undefined'
    expect(container.querySelector('.hm-icon3d').parentElement.className).not.toMatch(/undefined/)
  })

  it('ProgressSteps shows step icons; only the current one floats', () => {
    const steps = [
      { label: 'Details', icon: 'id-card' },
      { label: 'Vehicle', icon: 'scooter' },
      { label: 'Review', icon: 'check' },
    ]
    const { container } = render(<ProgressSteps steps={steps} current={1} label="Onboarding progress" />)
    const icons = container.querySelectorAll('ol .hm-icon3d')
    expect(icons).toHaveLength(3)
    expect([...icons].map((icon) => icon.classList.contains('hm-icon3d-float'))).toEqual([false, true, false])
  })
})
