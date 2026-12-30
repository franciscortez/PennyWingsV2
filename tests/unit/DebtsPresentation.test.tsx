import { act, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DebtRow } from '@/features/debts/components/DebtRow'
import { DebtsListSection } from '@/features/debts/components/DebtsListSection'
import { DebtsSummarySection } from '@/features/debts/components/DebtsSummarySection'
import type { Debt } from '@/features/debts/model/debts.types'

const mockDebts: Debt[] = [
  {
    id: 'debt-1',
    userId: 'user-1',
    providerName: 'Atome BNPL',
    debtType: 'bnpl',
    originalAmount: 10000,
    outstandingAmount: 4000,
    reopenedCount: 0,
    dueDate: '2026-10-31',
    note: 'Phone installments',
    status: 'outstanding',
    paidAt: null,
    createdAt: '2026-10-01T00:00:00Z',
    updatedAt: '2026-10-01T00:00:00Z',
  },
  {
    id: 'debt-2',
    userId: 'user-1',
    providerName: 'SPayLater',
    debtType: 'bnpl',
    originalAmount: 5000,
    outstandingAmount: 0,
    reopenedCount: 0,
    dueDate: null,
    note: null,
    status: 'paid',
    paidAt: '2026-09-15T00:00:00Z',
    createdAt: '2026-08-01T00:00:00Z',
    updatedAt: '2026-09-15T00:00:00Z',
  },
]

describe('Debts Presentation', () => {
  describe('DebtsSummarySection', () => {
    it('displays formatted monetary figures and due status counts', () => {
      render(
        <DebtsSummarySection
          totalOutstanding={12500}
          totalSettled={25000}
          overdueCount={1}
          dueSoonCount={2}
        />,
      )

      expect(screen.getByText('Total Outstanding')).toBeInTheDocument()
      expect(screen.getByText(/12,500/)).toBeInTheDocument()
      expect(screen.getByText(/25,000/)).toBeInTheDocument()
      const urgency = screen.getByRole('status', { name: 'Payment Urgency' })
      expect(urgency).toHaveTextContent('1 Overdue')
      expect(urgency).toHaveTextContent('2 Due Soon')
    })
  })

  describe('DebtRow', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('refreshes an open row at Manila midnight and when the page is restored', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-10-27T15:59:59Z'))
      render(
        <table><tbody><DebtRow debt={mockDebts[0]} onHistory={vi.fn()} /></tbody></table>,
      )

      expect(screen.getByText('Due Oct 31, 2026')).toBeInTheDocument()
      act(() => { vi.advanceTimersByTime(1000) })
      expect(screen.getByText('Due in 3 days')).toBeInTheDocument()

      vi.setSystemTime(new Date('2026-10-30T15:59:59Z'))
      act(() => { window.dispatchEvent(new Event('pageshow')) })
      expect(screen.getByText('Due in 1 day')).toBeInTheDocument()
      act(() => { vi.advanceTimersByTime(1000) })
      expect(screen.getByText('Due today')).toBeInTheDocument()
      act(() => { vi.advanceTimersByTime(86_400_000) })
      expect(screen.getByText('Overdue by 1 day')).toBeInTheDocument()
    })

    it('hides urgency for an archived debt with a positive balance and a past due date', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-11-01T00:00:00Z'))
      const debt: Debt = { ...mockDebts[0], status: 'archived' }
      render(
        <table><tbody><DebtRow debt={debt} onHistory={vi.fn()} /></tbody></table>,
      )

      const row = screen.getByRole('row', { name: 'Debt: Atome BNPL' })
      expect(row).toHaveTextContent('Archived')
      expect(row).toHaveTextContent('₱4,000.00')
      expect(row).not.toHaveTextContent(/due/i)
    })

    it('renders provider name, debt type, progress, and pay button', () => {
      const onPay = vi.fn()
      const onHistory = vi.fn()

      render(
        <table><tbody><DebtRow
          debt={mockDebts[0]}
          onPay={onPay}
          onHistory={onHistory}
        /></tbody></table>,
      )

      expect(screen.getByText('Atome BNPL')).toBeInTheDocument()
      expect(screen.getByText('Buy Now Pay Later')).toBeInTheDocument()
      expect(screen.getByText('60% paid')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Pay' })).toBeInTheDocument()
    })
  })

  describe('DebtsListSection', () => {
    it('uses semantic search and delegates tab and type filters cleanly without putting search text in the URL', async () => {
      const user = userEvent.setup()
      const onActiveTabChange = vi.fn()
      const onTypeFilterChange = vi.fn()

      render(
        <MemoryRouter initialEntries={['/debts?repayment=payment-1']}>
          <DebtsListSection
            activeTab="paid"
            debts={mockDebts}
            onActiveTabChange={onActiveTabChange}
            onAddDebt={vi.fn()}
            onArchive={vi.fn()}
            onEdit={vi.fn()}
            onHistory={vi.fn()}
            onPay={vi.fn()}
            onTypeFilterChange={onTypeFilterChange}
            onUnarchive={vi.fn()}
            typeFilter="bnpl"
          />
        </MemoryRouter>,
      )

      const search = screen.getByRole('searchbox', { name: 'Search debts' })
      expect(search.closest('search')).toBeInTheDocument()
      const type = within(screen.getByRole('radiogroup', { name: 'Filter by debt type' }))
      const settled = screen.getByRole('button', { name: /Settled/ })
      expect(settled).toHaveAttribute('aria-pressed', 'true')
      expect(type.getAllByRole('radio')).toHaveLength(5)
      expect(type.getByRole('radio', { name: 'BNPL' })).toBeChecked()
      expect(screen.getByText('SPayLater')).toBeInTheDocument()

      await user.type(search, 'SPay')
      expect(search).toHaveValue('SPay')
      await user.click(screen.getByRole('button', { name: /Active/ }))
      expect(onActiveTabChange).toHaveBeenCalledWith('outstanding')
      await user.click(type.getByRole('radio', { name: 'Credit Card' }))
      expect(onTypeFilterChange).toHaveBeenCalledWith('credit_card')
    })

    it('filters between active and settled tabs', async () => {
      const user = userEvent.setup()

      render(
        <MemoryRouter>
          <DebtsListSection
            debts={mockDebts}
            onAddDebt={vi.fn()}
            onArchive={vi.fn()}
            onEdit={vi.fn()}
            onHistory={vi.fn()}
            onPay={vi.fn()}
            onUnarchive={vi.fn()}
          />
        </MemoryRouter>,
      )

      // Active tab shows Atome BNPL
      expect(screen.getByText('Atome BNPL')).toBeInTheDocument()
      expect(screen.queryByText('SPayLater')).not.toBeInTheDocument()

      // Switch to Settled tab
      const settledTab = screen.getByRole('button', { name: /Settled/i })
      await user.click(settledTab)

      expect(screen.queryByText('Atome BNPL')).not.toBeInTheDocument()
      expect(screen.getByText('SPayLater')).toBeInTheDocument()
    })
  })
})
