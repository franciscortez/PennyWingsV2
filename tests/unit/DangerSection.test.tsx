import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { mockSuccess, mockError, mockConfirmDelete } = vi.hoisted(() => ({
  mockSuccess: vi.fn().mockResolvedValue(undefined),
  mockError: vi.fn().mockResolvedValue(undefined),
  mockConfirmDelete: vi.fn().mockResolvedValue(false),
}))

vi.mock('@/shared/lib/alert', () => ({
  alerts: {
    success: mockSuccess,
    error: mockError,
    confirmDelete: mockConfirmDelete,
  },
}))

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'test@example.com', app_metadata: {}, identities: [] },
    deleteAccount: vi.fn().mockResolvedValue({ error: null }),
    reauthenticateWithGoogleForDeletion: vi.fn().mockResolvedValue({ error: null }),
  }),
}))

import DangerSection from '@/features/profile/components/DangerSection'

describe('DangerSection delete all data flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('requires typing DELETE before calling onDeleteAllData', async () => {
    const user = userEvent.setup()
    const onDeleteAllData = vi.fn().mockResolvedValue(undefined)

    render(
      <MemoryRouter>
        <DangerSection
          googleReauthenticationComplete={false}
          onGoogleReauthenticationHandled={vi.fn()}
          onDeleteAllData={onDeleteAllData}
        />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Delete all my data' }))

    const confirmButton = screen.getByRole('button', { name: 'Delete all data' })
    expect(confirmButton).toBeDisabled()

    const input = screen.getByLabelText('Type DELETE to confirm')
    await user.type(input, 'delete')
    expect(confirmButton).toBeDisabled()

    await user.clear(input)
    await user.type(input, 'DELETE')
    expect(confirmButton).toBeEnabled()

    await user.click(confirmButton)

    await waitFor(() => {
      expect(onDeleteAllData).toHaveBeenCalledTimes(1)
    })
    expect(mockSuccess).toHaveBeenCalledWith(
      'All of your financial data has been deleted.',
    )
  })

  it('shows an error alert when deleting user data fails', async () => {
    const user = userEvent.setup()
    const onDeleteAllData = vi.fn().mockRejectedValue(new Error('RPC failed'))

    render(
      <MemoryRouter>
        <DangerSection
          googleReauthenticationComplete={false}
          onGoogleReauthenticationHandled={vi.fn()}
          onDeleteAllData={onDeleteAllData}
        />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Delete all my data' }))
    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE')
    await user.click(screen.getByRole('button', { name: 'Delete all data' }))

    await waitFor(() => {
      expect(mockError).toHaveBeenCalledWith('RPC failed')
    })
  })
})
