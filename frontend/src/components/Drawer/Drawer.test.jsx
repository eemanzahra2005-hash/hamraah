// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Drawer } from './Drawer'

// UI round "professional tables": the details drawer follows the WAI-ARIA
// dialog pattern: named by its title, the focus goes in, Esc closes it,
// Tab stays inside, and the page behind does not scroll.

function renderDrawer(props = {}, above = null) {
  const onClose = vi.fn()
  const utils = render(
    <>
      <button type="button">Row link</button>
      {above}
      <Drawer
        open
        title="Fuel #1A2B3C4D"
        onClose={onClose}
        footer={<button type="button">Open full page</button>}
        {...props}
      >
        <a href="#map">Map</a>
      </Drawer>
    </>,
  )
  return { onClose, ...utils }
}

describe('Drawer', () => {
  it('is a modal dialog named by its title, and takes the focus', () => {
    renderDrawer()
    const dialog = screen.getByRole('dialog', { name: 'Fuel #1A2B3C4D' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveFocus()
    expect(document.body.style.overflow).toBe('hidden') // the page behind is locked
  })

  it('closes with Escape and with the close button', () => {
    const { onClose } = renderDrawer()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Close details' }))
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('leaves Escape to a dialog opened on top of it', () => {
    // e.g. "Cancel this request?" (ConfirmModal, portaled to <body>)
    const { onClose } = renderDrawer({}, <div role="dialog" aria-modal="true" aria-label="Cancel this request?" />)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('keeps Tab inside (focus trap)', () => {
    renderDrawer()
    const close = screen.getByRole('button', { name: 'Close details' })
    const last = screen.getByRole('button', { name: 'Open full page' })
    last.focus()
    fireEvent.keyDown(last, { key: 'Tab' })
    expect(close).toHaveFocus() // from the last element back to the first
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true })
    expect(last).toHaveFocus()
  })

  it('renders nothing when closed', () => {
    renderDrawer({ open: false })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
