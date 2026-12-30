import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'
import type { PropsWithChildren } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { invalidateDebtCaches } from '@/workflows/financial-cache/invalidate-financial-caches'
import { useDebtsData } from '@/features/debts/hooks/useDebtsData'
import { useFinancialDate } from '@/shared/hooks/useFinancialDate'
import { addDays, daysUntil, toDateInputValue } from '@/shared/lib/date'
import { AddChargeModal } from '@/features/debts/components/AddChargeModal'
import { DebtRow } from '@/features/debts/components/DebtRow'
import { PayDebtModal } from '@/features/debts/components/PayDebtModal'
import { fetchDebts } from '@/features/debts/api/debts.service'
import type { Debt } from '@/features/debts/model/debts.types'

vi.mock('@/features/debts/api/debts.service', () => ({
  addDebtCharge: vi.fn(),
  archiveDebt: vi.fn(),
  removeDebt: vi.fn().mockResolvedValue(undefined),
  createDebt: vi.fn(),
  fetchDebtCharges: vi.fn().mockResolvedValue([]),
  fetchDebtPayments: vi.fn().mockResolvedValue([]),
  fetchDebts: vi.fn().mockResolvedValue([]),
  payDebt: vi.fn(),
  reverseDebtPayment: vi.fn(),
  unarchiveDebt: vi.fn(),
  updateDebt: vi.fn(),
  voidDebtCharge: vi.fn(),
}))

const originalTimeZone = process.env.TZ

const useTimeZone = (timeZone: string) => {
  process.env.TZ = timeZone
}

const baseDebt: Debt = {
  id: 'debt-1',
  userId: 'user-1',
  providerName: 'Atome',
  debtType: 'bnpl',
  originalAmount: 5000,
  outstandingAmount: 2000,
  reopenedCount: 0,
  dueDate: null,
  note: null,
  status: 'outstanding',
  paidAt: null,
  createdAt: '2026-10-01T00:00:00Z',
  updatedAt: '2026-10-01T00:00:00Z',
}

afterEach(() => {
  vi.useRealTimers()

  if (originalTimeZone === undefined) {
    delete process.env.TZ
  } else {
    process.env.TZ = originalTimeZone
  }
})

// 00:30 on 4 Oct in Manila (UTC+8) is still 3 Oct in UTC. A UTC slice of the
// clock therefore yields yesterday for the first eight hours of every local day.
describe('local calendar date at 00:30 in UTC+8', () => {
  beforeEach(() => {
    useTimeZone('Asia/Manila')
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-10-03T16:30:00Z'))
  })

  it('reports the local day for today and day arithmetic', () => {
    expect(toDateInputValue()).toBe('2026-10-04')
    expect(toDateInputValue(addDays(new Date(), 3))).toBe('2026-10-07')
    expect(daysUntil('2026-10-04')).toBe(0)
    expect(daysUntil('2026-10-07')).toBe(3)
    expect(daysUntil('2026-10-03')).toBe(-1)
    expect(daysUntil(null)).toBeNull()
  })

  it('defaults the payment date to the local day', () => {
    render(
      <PayDebtModal accounts={[]} debt={baseDebt} onClose={vi.fn()} onSubmit={vi.fn()} saving={false} />,
    )

    expect(screen.getByLabelText('Payment Date')).toHaveValue('2026-10-04')
  })

  it('submits the purchase with the local day as the default charge date', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(true)
    render(<AddChargeModal debt={baseDebt} onClose={vi.fn()} onSubmit={onSubmit} saving={false} />)

    await user.type(screen.getByLabelText(/Purchase Amount/i), '50')
    await user.click(screen.getByRole('button', { name: 'Add Purchase' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ charge_date: '2026-10-04' }))
  })

  it('counts due-today as due soon and yesterday as overdue', async () => {
    vi.mocked(fetchDebts).mockResolvedValue([
      { ...baseDebt, id: 'due-today', dueDate: '2026-10-04' },
      { ...baseDebt, id: 'due-yesterday', dueDate: '2026-10-03' },
      { ...baseDebt, id: 'due-in-3', dueDate: '2026-10-07' },
      { ...baseDebt, id: 'due-in-4', dueDate: '2026-10-08' },
    ])
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useDebtsData('user-1', invalidateDebtCaches), { wrapper })

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.overdueCount).toBe(1)
    expect(result.current.dueSoonCount).toBe(2)
  })
})

// A date-only string parses as UTC midnight, which is the previous local day
// west of UTC. The card must compare calendar days, not instants.
describe('debt card due date west of UTC', () => {
  beforeEach(() => {
    useTimeZone('America/New_York')
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-10-04T16:00:00Z'))
  })

  it('uses Manila for urgency while preserving the printed calendar date', () => {
    const { rerender } = render(
      <table><tbody><DebtRow debt={{ ...baseDebt, dueDate: '2026-10-04' }} onPay={vi.fn()} onHistory={vi.fn()} /></tbody></table>,
    )

    expect(screen.getByText('Overdue by 1 day')).toBeInTheDocument()

    rerender(<table><tbody><DebtRow debt={{ ...baseDebt, dueDate: '2026-10-05' }} onPay={vi.fn()} onHistory={vi.fn()} /></tbody></table>)
    expect(screen.getByText('Due today')).toBeInTheDocument()

    rerender(<table><tbody><DebtRow debt={{ ...baseDebt, dueDate: '2026-10-20' }} onPay={vi.fn()} onHistory={vi.fn()} /></tbody></table>)

    expect(screen.getByText('Due Oct 20, 2026')).toBeInTheDocument()
  })

  it('keeps the financial day stable across a device timezone change and refreshes on focus', () => {
    vi.setSystemTime(new Date('2026-10-04T12:00:00Z'))
    const { result } = renderHook(useFinancialDate)
    expect(toDateInputValue()).toBe('2026-10-04')
    expect(result.current).toBe('2026-10-04')

    useTimeZone('Pacific/Kiritimati')
    act(() => { window.dispatchEvent(new Event('focus')) })
    expect(toDateInputValue()).toBe('2026-10-05')
    expect(result.current).toBe('2026-10-04')

    vi.setSystemTime(new Date('2026-10-04T16:00:00Z'))
    act(() => { window.dispatchEvent(new Event('focus')) })
    expect(result.current).toBe('2026-10-05')
  })
})
