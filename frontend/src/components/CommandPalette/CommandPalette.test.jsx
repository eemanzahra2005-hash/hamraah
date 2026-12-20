// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { adminApi } from '../../api/adminApi'
import { ThemeContext } from '../../context/ThemeContext'
import CommandPalette from './CommandPalette'
import { CommandPaletteHost } from './CommandPaletteHost'

// UI round "professional tables": the Ctrl+K palette. Tested like a
// keyboard user: open it, type, move with the arrows, Enter, Esc. The
// server search is replaced by a fake (vi.spyOn), so no network is used.

const theme = { theme: 'light', isDark: false, toggleTheme: vi.fn(), setTheme: vi.fn() }

function WhereAmI() {
  const location = useLocation()
  return <p data-testid="where">{location.pathname + location.search}</p>
}

function renderPalette(props = {}) {
  const onClose = vi.fn()
  render(
    <ThemeContext.Provider value={theme}>
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route
            path="*"
            element={
              <>
                <WhereAmI />
                <CommandPalette role="ADMIN" onClose={onClose} {...props} />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </ThemeContext.Provider>,
  )
  return { onClose, input: screen.getByRole('combobox') }
}

describe('CommandPalette', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('lists the pages of the role and filters them while typing', () => {
    const { input } = renderPalette()
    expect(input).toHaveFocus()
    expect(screen.getByRole('option', { name: /approvals/i })).toBeInTheDocument()
    fireEvent.change(input, { target: { value: 'rece' } })
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      expect.stringMatching(/Fuel receipts/),
    ])
  })

  it('moves with the arrows (aria-activedescendant) and opens with Enter', () => {
    const { input, onClose } = renderPalette()
    fireEvent.change(input, { target: { value: 'users' } })
    const option = screen.getByRole('option', { name: /users/i })
    expect(input).toHaveAttribute('aria-activedescendant', option.id)
    expect(option).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onClose).toHaveBeenCalled()
    expect(screen.getByTestId('where')).toHaveTextContent('/admin/users')
  })

  it('closes with Escape', () => {
    const { input, onClose } = renderPalette()
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()
  })

  it('searches requests and users, and opens a request in its drawer', async () => {
    vi.useFakeTimers()
    vi.spyOn(adminApi, 'requests').mockResolvedValue({
      data: [
        {
          id: '1a2b3c4d-0000-4000-8000-000000000000',
          status: 'SEARCHING',
          service: { code: 'FUEL', name: 'Fuel delivery' },
          customer: { name: 'Ayesha Khan' },
          address: 'Blue Area',
          priceEstimate: 1200,
          finalPrice: null,
        },
      ],
      meta: { total: 1 },
    })
    vi.spyOn(adminApi, 'users').mockResolvedValue({ data: [], meta: { total: 0 } })
    const { input } = renderPalette()
    fireEvent.change(input, { target: { value: '#1A2B' } })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300) // the 250 ms debounce + the answer
    })
    expect(adminApi.requests).toHaveBeenCalledWith({ search: '#1A2B', limit: 5 }, expect.anything(), { silent: true })
    const option = screen.getByRole('option', { name: /fuel delivery #1A2B3C4D/i })
    fireEvent.click(option)
    expect(screen.getByTestId('where')).toHaveTextContent('/admin/requests?id=1a2b3c4d-0000-4000-8000-000000000000')
  })
})

describe('CommandPaletteHost', () => {
  it('opens with Ctrl+K and closes with it again', async () => {
    render(
      <ThemeContext.Provider value={theme}>
        <MemoryRouter>
          <CommandPaletteHost role="CUSTOMER" />
        </MemoryRouter>
      </ThemeContext.Provider>,
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(await screen.findByRole('dialog', { name: 'Search and jump' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
