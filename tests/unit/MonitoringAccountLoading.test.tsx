import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { GoalModal } from '@/features/goals/components/GoalModal'
import type { Goal } from '@/features/goals/model/goals.types'
import Monitoring from '@/pages/monitoring/Monitoring'
import { emptyMonitoringData } from '@/workflows/monitoring/load-monitoring'
import { resetDocumentStyles, stubScrollEnvironment } from '../helpers/scrollEnvironment'

vi.mock('@/features/auth', () => ({ useAuth: () => ({ user: { id: 'user' } }) }))
vi.mock('@/workflows/monitoring/useMonitoringData', () => ({
  useMonitoringData: () => ({
    ...emptyMonitoringData,
    accounts: [],
    expenseCategories: [{ id: 'groceries', name: 'Groceries' }],
    hasLoadedData: true,
    optionsLoading: true,
    saving: false,
  }),
}))

beforeEach(() => { stubScrollEnvironment() })
afterEach(() => {
  cleanup()
  resetDocumentStyles()
  vi.restoreAllMocks()
})

it('keeps budget actions and goal dismissal available while account choices load', () => {
  render(<MemoryRouter><Monitoring /></MemoryRouter>)
  const header = within(screen.getByRole('banner'))
  fireEvent.click(header.getByRole('button', { name: 'New budget' }))
  expect(screen.getByRole('button', { name: 'Create budget' })).toBeEnabled()
  expect(screen.getByRole('radio', { name: 'Groceries' })).toBeEnabled()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Goals' }))
  fireEvent.click(header.getByRole('button', { name: 'New goal' }))
  expect(screen.getByText('Loading accounts…')).toBeVisible()
  expect(screen.getByRole('radio', { name: 'Manual saved amount' })).toBeChecked()
  expect(screen.getByRole('button', { name: 'Create goal' })).toBeEnabled()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it.each(['card', 'wallet'])('keeps a missing %s linked until an explicit source change', kind => {
  const goal: Goal = {
    name: 'Tuition', id: 'tuition', currentAmount: 40, targetAmount: 100, targetDate: null,
    linkedCardId: kind === 'card' ? 'bank-id' : null, linkedWalletId: kind === 'wallet' ? 'wallet-id' : null,
    linkedAccount: null, progress: 40, remainingAmount: 60, createdAt: null, daysLeft: null,
  }
  const onSubmit = vi.fn().mockResolvedValue(true)
  const form = (loading: boolean) => (
    <GoalModal goal={goal} accounts={[]} mode="edit" saving={false} optionsLoading={loading}
      optionsUnavailable={!loading} onClose={vi.fn()} onSubmit={onSubmit} />
  )
  const { rerender } = render(form(true))
  const source = screen.getByRole('radio', { name: /Current (bank card|wallet)/ })
  expect(source).toBeChecked()
  rerender(form(false))
  expect(screen.getByText(/linked account is unavailable/)).toBeVisible()
  expect(source).toBeChecked()
  fireEvent.click(screen.getByRole('button', { name: 'Save goal' }))
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
    linkedCardId: goal.linkedCardId, linkedWalletId: goal.linkedWalletId,
  }))
  fireEvent.click(screen.getByRole('radio', { name: 'Manual saved amount' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save goal' }))
  expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ linkedCardId: null, linkedWalletId: null }))
})
