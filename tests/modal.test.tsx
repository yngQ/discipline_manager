import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import Modal from '../src/components/Modal'

function ModalHarness() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Открыть</button>
      <Modal open={open} title="Проверка" onClose={() => setOpen(false)}>
        <button>Первое действие</button>
        <button>Второе действие</button>
      </Modal>
    </>
  )
}

describe('Modal keyboard behavior', () => {
  it('traps focus, closes on Escape and restores trigger focus', async () => {
    const user = userEvent.setup()
    render(<ModalHarness />)
    const trigger = screen.getByRole('button', { name: 'Открыть' })

    await user.click(trigger)
    const dialog = screen.getByRole('dialog', { name: 'Проверка' })
    const close = screen.getByRole('button', { name: 'Закрыть' })
    await waitFor(() => expect(document.activeElement).toBe(close))
    expect(dialog.getAttribute('aria-modal')).toBe('true')

    await user.tab({ shift: true })
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Второе действие' }),
    )

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })
})
