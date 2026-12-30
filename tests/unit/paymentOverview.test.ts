import { describe, expect, it } from 'vitest'

import { paymentPath } from '@/shared/config/payments'
import { paymentOverview } from '@/workflows/recurring-payments/paymentOverview'
import { debt, plan } from '../helpers/paymentRecords'

const today = '2027-01-15'

describe('combined payment overview', () => {
  it('orders mixed payments, includes muted bills and keeps undated debts last', () => {
    const result = paymentOverview([
      debt({ id: 'undated', dueDate: null, outstandingAmount: 12.34 }),
      debt({ id: 'paid', status: 'paid' }),
      debt({ id: 'archived', status: 'archived' }),
      debt({ id: 'empty', outstandingAmount: 0 }),
      debt(),
    ], [
      plan('later', ['2027-01-20'], { reminderDays: null }),
      plan('today', [today]),
      plan('late', ['2026-11-15', '2026-12-15', today]),
    ], today)
    expect(result.outstanding).toBe(121234n)
    expect(result.upcoming).toEqual({ count: 3, centavos: 164700n })
    expect(result.payments.map(item => item.id)).toEqual(['late-1', 'today-1', 'debt', 'later-1', 'undated'])
    expect(result.payments[0].overdueCount).toBe(2)
  })

  it('shows one installment instead of its debt and caps future amounts at the remaining balance', () => {
    const linked = debt({ outstandingAmount: 625.12 })
    const loan = plan('loan', [today, '2027-02-15'], { debtId: linked.id, debt: linked, categoryId: null })
    loan.occurrences[0].paidAmount = 250
    const result = paymentOverview([linked], [loan], today)
    expect(result.payments).toMatchObject([{ id: 'loan-1', kind: 'repayment', amount: 299 }])
    expect(result.outstanding).toBe(62512n)
    expect(result.upcoming).toEqual({ count: 2, centavos: 62512n })
    loan.occurrences[0].status = 'paid'
    linked.outstandingAmount = 326.12
    expect(paymentOverview([linked], [loan], today).payments).toMatchObject([{ id: 'loan-2', amount: 326.12 }])
  })

  it('keeps paused debt balances visible without inventing a due date and restores unplanned debt when tracking ends', () => {
    const linked = debt()
    const loan = plan('loan', ['2027-01-18'], { status: 'paused', pausedOn: today, debtId: linked.id, debt: linked })
    expect(paymentOverview([linked], [loan], today)).toMatchObject({ payments: [], outstanding: 120000n })
    for (const status of ['completed', 'cancelled'] as const) {
      expect(paymentOverview([linked], [{ ...loan, status }], today).payments).toMatchObject([{ kind: 'debt', id: linked.id }])
    }
    expect(paymentOverview([], [plan('cancelled', [today], { status: 'cancelled' })], today).payments).toEqual([])
  })

  it('only lists open payments and keeps overdue amounts out of the upcoming total', () => {
    const subscription = plan('music', ['2026-10-15', '2026-11-15', '2026-12-15', '2027-03-02'])
    subscription.occurrences[0].status = 'paid'
    subscription.occurrences[1].status = 'skipped'
    const result = paymentOverview([], [subscription], today)
    expect(result.payments).toMatchObject([{ id: 'music-3', kind: 'expense', overdueCount: 1 }])
    expect(result.upcoming).toEqual({ count: 0, centavos: 0n })
    expect(result.outstanding).toBe(0n)
  })

  it('encodes payment identifiers without changing the selected view', () => {
    expect(paymentPath('all')).toBe('/payments')
    const target = new URL(paymentPath('recurring', { payment: 'token&view=debts' }), 'https://example.test')
    expect(target.searchParams.get('payment')).toBe('token&view=debts')
    expect(target.searchParams.getAll('view')).toEqual(['recurring'])
  })
})
