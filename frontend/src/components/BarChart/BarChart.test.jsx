// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BarChart, BarList } from './BarChart'

// UI round "3D charts": the 3D look itself is CSS (checked in the browser);
// these tests check what the CSS needs from React and what a screen reader
// or keyboard user gets.
const days = [
  { date: 'Mon 14', completed: 2, open: 0, cancelled: 1 },
  { date: 'Tue 15', completed: 4, open: 1, cancelled: 1 },
  { date: 'Wed 16', completed: 0, open: 0, cancelled: 0 },
  { date: 'Thu 17', completed: 6, open: 1, cancelled: 1 },
]
const series = [
  { key: 'completed', label: 'Completed', tone: 'success' },
  { key: 'open', label: 'Still open', tone: 'primary' },
  { key: 'cancelled', label: 'Cancelled', tone: 'slate' },
]
const renderChart = (props = {}) =>
  render(
    <BarChart
      data={days}
      series={series}
      labelOf={(day) => day.date}
      detailOf={(day) => `(${day.completed + day.open + day.cancelled} booked)`}
      {...props}
    />,
  )
const bars = () => screen.getAllByRole('listitem').filter((item) => item.closest('ol'))

describe('3D bar chart', () => {
  it('gives every bar its height (--p) and its place in the stagger (--i)', () => {
    renderChart()
    const items = bars()
    expect(items).toHaveLength(4)
    // Thu = 8 is the biggest bar, Mon = 3 of 8, the empty day has no column
    expect(items[3].style.getPropertyValue('--p')).toBe('1')
    expect(items[0].style.getPropertyValue('--p')).toBe(String(3 / 8))
    expect(items[2].style.getPropertyValue('--p')).toBe('0')
    expect(items[1].style.getPropertyValue('--i')).toBe('1')
  })

  it('stacks one part per series with a value, and none for a zero', () => {
    const { container } = renderChart()
    const parts = (index) => bars()[index].querySelectorAll('[style*="flex-grow"]')
    expect(parts(1)).toHaveLength(3)
    expect(parts(0)).toHaveLength(2) // "still open" is 0 on Monday
    expect(parts(2)).toHaveLength(0)
    // a CSS Module class that does not exist would show up as "undefined"
    expect(container.innerHTML).not.toMatch(/undefined/)
    expect(container.firstChild).toHaveAttribute('data-chart', 'bars-3d')
  })

  it('reads every bar to a screen reader and shows a tooltip with ALL the counts', () => {
    renderChart()
    expect(screen.getByText('Thu 17: Completed 6, Still open 1, Cancelled 1 (8 booked)')).toBeInTheDocument()
    // the tooltip lists the zeros too, so "0 still open" is visible on hover
    const tip = within(bars()[0]).getByText('Mon 14', { selector: 'strong' }).parentElement
    expect(tip).toHaveTextContent('Completed2Still open0Cancelled1(3 booked)')
    expect(tip.closest('[aria-hidden="true"]')).not.toBeNull() // not read twice
  })

  it('is one tab stop: the arrow keys, Home and End move between the bars', () => {
    renderChart()
    const items = bars()
    // the latest day can take focus, the others wait for the arrow keys
    expect(items.map((item) => item.tabIndex)).toEqual([-1, -1, -1, 0])
    items[3].focus()
    fireEvent.keyDown(items[3], { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(items[2])
    fireEvent.keyDown(items[2], { key: 'Home' })
    expect(document.activeElement).toBe(items[0])
    fireEvent.keyDown(items[0], { key: 'ArrowLeft' }) // stays on the first bar
    expect(document.activeElement).toBe(items[0])
    fireEvent.keyDown(items[0], { key: 'End' })
    expect(document.activeElement).toBe(items[3])
    expect(bars().filter((item) => item.tabIndex === 0)).toHaveLength(1)
  })

  it('marks the outer bars so their tooltip stays inside the card', () => {
    renderChart()
    expect(bars().map((item) => item.dataset.edge ?? '')).toEqual(['start', 'start', 'end', 'end'])
  })

  it('shows the empty text when every bar is 0', () => {
    renderChart({ data: [{ date: 'Mon 14', completed: 0, open: 0, cancelled: 0 }], emptyText: 'No requests yet.' })
    expect(screen.getByText('No requests yet.')).toBeInTheDocument()
    expect(screen.queryByRole('list')).toBeNull()
  })
})

describe('3D tube list', () => {
  const services = [
    { label: 'Fuel Delivery', count: 39, icon: 'fuel' },
    { label: 'Towing', count: 8, icon: 'tow-truck' },
  ]

  it('draws a glossy tube per row, filled to its share, with a 3D icon', () => {
    const { container } = render(
      <BarList items={services} valueOf={(row) => row.count} labelOf={(row) => row.label} iconOf={(row) => row.icon} />,
    )
    expect(screen.getByRole('img', { name: 'Fuel Delivery: 39' })).toHaveClass('hm-tube')
    const fills = container.querySelectorAll('.hm-tube-fill')
    expect(fills[0].style.width).toBe('100%')
    expect(parseFloat(fills[1].style.width)).toBeCloseTo((8 / 39) * 100)
    expect(container.querySelectorAll('.hm-icon3d img')).toHaveLength(2)
    // the rows fill one after another
    expect(screen.getAllByRole('listitem')[1].style.getPropertyValue('--i')).toBe('1')
  })
})
