import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'

import { PasswordInput } from '@/features/auth/components/PasswordInput'

it('announces whether the password is visible', async () => {
  const user = userEvent.setup()
  render(<PasswordInput id="password" label="Password" />)
  const input = screen.getByLabelText('Password')
  const toggle = screen.getByRole('button', { name: 'Show password', pressed: false })
  expect(input).toHaveAttribute('type', 'password')

  await user.click(toggle)
  expect(screen.getByRole('button', { name: 'Hide password', pressed: true })).toBe(toggle)
  expect(input).toHaveAttribute('type', 'text')

  await user.click(toggle)
  expect(screen.getByRole('button', { name: 'Show password', pressed: false })).toBe(toggle)
  expect(input).toHaveAttribute('type', 'password')
})
