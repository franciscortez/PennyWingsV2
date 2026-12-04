import { render, screen } from '@testing-library/react'
import { Link, MemoryRouter, useLocation, useNavigate } from 'react-router'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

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
      expect(screen.getByText(/1 Overdue/i)).toBeInTheDocument()
      expect(screen.getByText(/2 Due Soon/i)).toBeInTheDocument()
    })
  })

  describe('DebtRow', () => {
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
    it('reads filters from the URL and replaces them without losing the repayment link', async () => {
      const user = userEvent.setup()
      function LocationControls() {
        const location = useLocation()
        const navigate = useNavigate()
        return (
          <>
            <output aria-label="Current URL">{location.pathname + location.search}</output>
            <button onClick={() => navigate(-1)}>Back</button>
            <Link to="/debts?tab=invalid&type=invalid">Open invalid filters</Link>
          </>
        )
      }

      render(
        <MemoryRouter initialEntries={['/previous', '/debts?repayment=payment-1&tab=paid&q=SPay&type=bnpl']}>
          <LocationControls />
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

      const search = screen.getByRole('searchbox', { name: 'Search debts' })
      expect(search.closest('search')).toBeInTheDocument()
      const type = screen.getByRole('combobox', { name: 'Filter by debt type' })
      const settled = screen.getByRole('button', { name: /Settled/ })
      expect(settled).toHaveAttribute('aria-pressed', 'true')
      expect(search).toHaveValue('SPay')
      expect(type).toHaveValue('bnpl')
      expect(screen.getByText('SPayLater')).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: /Active/ }))
      await user.clear(search)
      await user.type(search, 'Atome')
      await user.selectOptions(type, 'credit_card')
      const url = screen.getByLabelText('Current URL')
      expect(Object.fromEntries(new URL(url.textContent, 'https://example.test').searchParams)).toEqual({
        q: 'Atome',
        repayment: 'payment-1',
        type: 'credit_card',
      })
      expect(screen.queryByText('Atome BNPL')).toBeNull()

      await user.click(screen.getByRole('button', { name: 'Back' }))
      expect(url).toHaveTextContent('/previous')
      await user.click(screen.getByRole('link', { name: 'Open invalid filters' }))
      expect(screen.getByRole('button', { name: /Active/ })).toHaveAttribute('aria-pressed', 'true')
      expect(search).toHaveValue('')
      expect(type).toHaveValue('all')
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
