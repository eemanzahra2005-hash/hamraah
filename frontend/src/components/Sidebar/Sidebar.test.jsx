// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { Sidebar } from './Sidebar'

// Logo + sidebar animations: the collapse / expand button and what a
// collapsed sidebar must still give screen-reader and mouse users
function renderSidebar(props) {
  return render(
    <MemoryRouter initialEntries={['/admin/approvals']}>
      <Sidebar role="ADMIN" open={false} onClose={vi.fn()} {...props} />
    </MemoryRouter>,
  )
}

describe('Sidebar collapse', () => {
  it('the button says what it will do and reports the state (aria-expanded)', () => {
    const onToggleCollapse = vi.fn()
    const { rerender } = renderSidebar({ collapsed: false, onToggleCollapse })

    const button = screen.getByRole('button', { name: 'Collapse sidebar' })
    expect(button).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(button)
    expect(onToggleCollapse).toHaveBeenCalledTimes(1)

    rerender(
      <MemoryRouter initialEntries={['/admin/approvals']}>
        <Sidebar role="ADMIN" open={false} onClose={vi.fn()} collapsed onToggleCollapse={onToggleCollapse} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('collapsed: every link keeps its name and gets a tooltip', () => {
    renderSidebar({ collapsed: true, onToggleCollapse: vi.fn() })
    // the label only fades (opacity), so the accessible name is still there
    const link = screen.getByRole('link', { name: 'Approvals' })
    expect(link).toHaveAttribute('title', 'Approvals')
    expect(link).toHaveAttribute('aria-current', 'page')
  })

  it('expanded: no tooltips (the labels are visible), and no button without a handler', () => {
    renderSidebar({ collapsed: false })
    expect(screen.getByRole('link', { name: 'Approvals' })).not.toHaveAttribute('title')
    expect(screen.queryByRole('button', { name: /sidebar/i })).toBeNull()
  })
})
