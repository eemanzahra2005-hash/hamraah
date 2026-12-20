// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { REQUEST_CHIPS } from '../../config/listFilters'
import { ActiveFilters } from '../ActiveFilters/ActiveFilters'
import { Pagination } from '../Pagination/Pagination'
import { FilterChips } from './FilterChips'

// UI round "professional tables": the filter chips (toggle buttons with live
// counts), the removable "active filter" chips and the pagination bar.

describe('FilterChips', () => {
  it('shows each status with its count and marks the active one', () => {
    const onChange = vi.fn()
    render(
      <FilterChips
        label="Filter by status"
        options={REQUEST_CHIPS}
        value="COMPLETED"
        onChange={onChange}
        counts={{ all: 74, SEARCHING: 2, COMPLETED: 51, CANCELLED: 9 }}
      />,
    )
    expect(screen.getByRole('group', { name: 'Filter by status' })).toBeInTheDocument()
    const completed = screen.getByRole('button', { name: /completed/i })
    expect(completed).toHaveAttribute('aria-pressed', 'true')
    expect(completed).toHaveTextContent('51')
    expect(screen.getByRole('button', { name: /^all/i })).toHaveTextContent('74')
    expect(screen.getByRole('button', { name: /accepted/i })).toHaveTextContent('0') // missing = 0

    fireEvent.click(screen.getByRole('button', { name: /searching/i }))
    expect(onChange).toHaveBeenCalledWith('SEARCHING')
  })
})

describe('ActiveFilters', () => {
  it('removes one filter or all of them', () => {
    const removeStatus = vi.fn()
    const clearAll = vi.fn()
    render(
      <ActiveFilters
        items={[
          { key: 'status', label: 'Status: Completed', onRemove: removeStatus },
          { key: 'date', label: 'Last 7 days', onRemove: vi.fn() },
        ]}
        onClearAll={clearAll}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Remove filter Status: Completed' }))
    expect(removeStatus).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(clearAll).toHaveBeenCalled()
  })

  it('shows nothing without filters', () => {
    const { container } = render(<ActiveFilters items={[]} onClearAll={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('Pagination', () => {
  const meta = { total: 74, page: 2, limit: 20, totalPages: 4 }

  it('says which rows are shown and marks the current page', () => {
    render(<Pagination meta={meta} page={2} onPage={vi.fn()} noun="requests" pageSize={20} onPageSize={vi.fn()} />)
    expect(screen.getByRole('navigation', { name: 'Pages of requests' })).toHaveTextContent(
      'Showing 21–40 of 74 requests',
    )
    expect(screen.getByRole('button', { name: /page 2/i })).toHaveAttribute('aria-current', 'page')
  })

  it('moves between pages and changes the page size', () => {
    const onPage = vi.fn()
    const onPageSize = vi.fn()
    render(<Pagination meta={meta} page={2} onPage={onPage} noun="requests" pageSize={20} onPageSize={onPageSize} />)
    fireEvent.click(screen.getByRole('button', { name: /next page/i }))
    expect(onPage).toHaveBeenCalledWith(3)
    fireEvent.change(screen.getByLabelText(/rows/i), { target: { value: '50' } })
    expect(onPageSize).toHaveBeenCalledWith(50)
  })

  it('cannot go before the first page', () => {
    render(<Pagination meta={{ ...meta, page: 1 }} page={1} onPage={vi.fn()} />)
    expect(screen.getByRole('button', { name: /previous page/i })).toBeDisabled()
  })

  // Regression (found in the live check): the page numbers appear only when
  // the first data arrives, while the page stays 1. The blue square behind
  // the current page must still be placed (it was left invisible).
  it('places the current-page square when the numbers appear after loading', () => {
    const { container, rerender } = render(<Pagination meta={null} page={1} onPage={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<Pagination meta={{ ...meta, page: 1 }} page={1} onPage={vi.fn()} />)
    expect(container.querySelector('[data-indicator]').style.opacity).toBe('1')
  })
})
