// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { DataTable, RowLink } from './DataTable'

// UI round "professional tables": the shared table. Tested the way a
// screen reader sees it: a table with a caption, column headers that say
// how they are sorted (aria-sort), rows, and the link in each row.

const rows = [
  { id: 'a', name: 'Ali', price: 500 },
  { id: 'b', name: 'Sara', price: 900 },
]
const columns = [
  {
    key: 'name',
    label: 'Name',
    sort: 'name',
    render: (row) => <RowLink to={`?id=${row.id}`}>{row.name}</RowLink>,
  },
  { key: 'price', label: 'Price', sort: 'price', sortFirst: 'desc', render: (row) => row.price },
  {
    key: 'actions',
    label: '',
    render: (row) => (
      <button type="button" onClick={() => {}}>
        Block {row.name}
      </button>
    ),
  },
]

function renderTable(props = {}) {
  return render(
    <MemoryRouter>
      <DataTable caption="People" columns={columns} rows={rows} sort="name" order="asc" {...props} />
    </MemoryRouter>,
  )
}

describe('DataTable', () => {
  it('is a real table with a caption, headers and one row per item', () => {
    renderTable()
    const table = screen.getByRole('table', { name: 'People' })
    expect(within(table).getAllByRole('columnheader')).toHaveLength(3)
    expect(within(table).getAllByRole('row')).toHaveLength(3) // header + 2
    expect(screen.getByRole('link', { name: 'Ali' })).toHaveAttribute('href', '/?id=a')
  })

  it('tells the sort order with aria-sort and toggles it on click', () => {
    const onSort = vi.fn()
    renderTable({ onSort })
    const nameHeader = screen.getByRole('columnheader', { name: /name/i })
    expect(nameHeader).toHaveAttribute('aria-sort', 'ascending')
    expect(screen.getByRole('columnheader', { name: /price/i })).not.toHaveAttribute('aria-sort')

    fireEvent.click(within(nameHeader).getByRole('button'))
    expect(onSort).toHaveBeenLastCalledWith('name', 'desc') // same column: flip
    fireEvent.click(screen.getByRole('button', { name: /price/i }))
    expect(onSort).toHaveBeenLastCalledWith('price', 'desc') // new column: its first order
  })

  it('opens a row on click, but not when a button in it is clicked', () => {
    const onOpen = vi.fn()
    renderTable({ onOpen })
    fireEvent.click(screen.getByText('900'))
    expect(onOpen).toHaveBeenCalledWith(rows[1])
    onOpen.mockClear()
    fireEvent.click(screen.getByRole('button', { name: 'Block Ali' }))
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('shows skeleton rows (hidden from screen readers) while loading', () => {
    renderTable({ loading: true, rows: [], skeletonRows: 4 })
    const table = screen.getByRole('table')
    expect(table.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
    // only the header row is exposed; the 4 placeholders are aria-hidden
    expect(within(table).getAllByRole('row')).toHaveLength(1)
    expect(table.querySelectorAll('tbody tr[aria-hidden="true"]')).toHaveLength(4)
  })

  it('shows the empty state instead of an empty table', () => {
    renderTable({ rows: [], empty: <p>Nothing here</p> })
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
  })

  it('marks live rows as fresh and the open row as selected', () => {
    renderTable({ freshIds: new Set(['b']), selectedId: 'a' })
    const [, first, second] = screen.getAllByRole('row')
    expect(first).toHaveAttribute('data-selected', 'true')
    expect(second).toHaveAttribute('data-fresh', 'true')
    expect(first).not.toHaveAttribute('data-fresh')
  })
})
