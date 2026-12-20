// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusTimeline } from './StatusTimeline'

// Day 13: the request timeline. Tests read the page like a user (or a
// screen reader) does: list items, their text, and aria-current="step".
// (CSS Modules are not processed in tests, so the class names are not
// checked; the ARIA attribute says which step is the current one.)

const history = [
  { status: 'REQUESTED', at: '2026-12-20T10:00:00Z', note: null },
  { status: 'SEARCHING', at: '2026-12-20T10:00:05Z', note: null },
  { status: 'ACCEPTED', at: '2026-12-20T10:01:00Z', note: 'Usman accepted your job.' },
  { status: 'ON_THE_WAY', at: '2026-12-20T10:02:00Z', note: null },
]
const items = () => screen.getAllByRole('listitem')

describe('StatusTimeline', () => {
  it('shows the whole happy path, with the current step marked', () => {
    render(<StatusTimeline history={history} status="ON_THE_WAY" />)
    expect(items().map((item) => item.querySelector('span').textContent.trim())).toEqual([
      'Requested',
      'Finding a provider',
      'Accepted',
      'On the way',
      'Arrived',
      'Work in progress',
      'Completed',
    ])
    const current = items()[3]
    expect(current).toHaveAttribute('aria-current', 'step')
    expect(items().filter((item) => item.hasAttribute('aria-current'))).toHaveLength(1)
  })

  it('happened steps show their time; future steps do not', () => {
    render(<StatusTimeline history={history} status="ON_THE_WAY" />)
    expect(within(items()[2]).getByText((_, el) => el?.tagName === 'TIME')).toHaveAttribute(
      'datetime',
      '2026-12-20T10:01:00Z',
    )
    expect(items()[4].querySelector('time')).toBeNull() // Arrived: still to come
  })

  it('shows a note from the history, and "what now" text for the current step', () => {
    render(<StatusTimeline history={history} status="ON_THE_WAY" />)
    expect(screen.getByText('Usman accepted your job.')).toBeInTheDocument()
    expect(screen.getByText('The provider is coming to you.')).toBeInTheDocument()
  })

  it('notes=false (public track page): no notes and no instructions', () => {
    render(<StatusTimeline history={history} status="ARRIVED" notes={false} />)
    expect(screen.queryByText('Usman accepted your job.')).not.toBeInTheDocument()
    expect(screen.queryByText(/OTP/)).not.toBeInTheDocument()
  })

  it('a cancelled request: only the steps that happened, then "Cancelled"', () => {
    const cancelled = [...history.slice(0, 2), { status: 'CANCELLED', at: '2026-12-20T10:03:00Z', note: null }]
    render(<StatusTimeline history={cancelled} status="CANCELLED" />)
    expect(items().map((item) => item.querySelector('span').textContent.trim())).toEqual([
      'Requested',
      'Finding a provider',
      'Cancelled',
    ])
    expect(items()[2]).toHaveAttribute('aria-current', 'step')
  })

  // UI animations: the pulsing ring (.hm-ping, a global class, so it can be
  // checked) is only on the step happening now, and is hidden from readers
  it('only the running step has the pulsing ring; a finished request has none', () => {
    const { unmount } = render(<StatusTimeline history={history} status="ON_THE_WAY" />)
    const rings = document.querySelectorAll('.hm-ping')
    expect(rings).toHaveLength(1)
    expect(items()[3]).toContainElement(rings[0])
    expect(rings[0]).toHaveAttribute('aria-hidden', 'true')
    unmount()

    render(<StatusTimeline status="COMPLETED" />)
    expect(document.querySelectorAll('.hm-ping')).toHaveLength(0)
  })

  it('without history (track page), the steps before the current one count as done', () => {
    render(<StatusTimeline status="ARRIVED" />)
    expect(items()).toHaveLength(7)
    expect(items()[4]).toHaveAttribute('aria-current', 'step')
    expect(screen.getByText('Tell the provider your 4-digit OTP.')).toBeInTheDocument()
  })
})
