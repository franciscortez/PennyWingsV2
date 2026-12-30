import { describe, expect, it } from 'vitest'

import {
  formatCentavos,
  cadenceLabel,
  openObligations,
  planEnd,
  previewDates,
  recurringFormSchema,
  reminderLabel,
  summarizeRecurring,
  type RecurringSchedule,
  type RecurringTerms,
} from '@/features/recurring/model'

function schedule(name: string, startDate: string, dues: [string, number][]): RecurringSchedule {
  return {
    id: name,
    name,
    startDate,
    amount: 549,
    categoryId: 'bills',
    reminderDays: 3,
    cardId: null,
    walletId: null,
    note: null,
    debtId: null,
    debt: null,
    intervalUnit: 'month',
    intervalCount: 1,
    endDate: null,
    installmentCount: null,
    status: 'active',
    pausedOn: null,
    version: 1,
    payments: [],
    occurrences: dues.map(([dueDate, amount], index) => ({
      id: dueDate, scheduleId: name, sequence: index + 1, dueDate, scheduledDate: dueDate, amount, paidAmount: 0,
      note: null, status: 'open', isOverridden: false, skipReason: null, reopenedCount: 0,
    })),
  }
}

const terms = (startDate: string, values: Partial<RecurringTerms> = {}): RecurringTerms => ({
  startDate, intervalUnit: 'month', intervalCount: 1, endDate: null, installmentCount: null, ...values,
})
const monthlyPreview = (startDate: string) => previewDates(terms(startDate))

describe('recurring payments', () => {
  it('clamps February to the last day and returns to the original anchor in March', () => {
    expect(monthlyPreview('2028-01-31')).toEqual(['2028-01-31', '2028-02-29', '2028-03-31'])
  })

  it('previews only valid dates inside the supported calendar', () => {
    expect(monthlyPreview('')).toEqual([])
    expect(monthlyPreview('2027-02-29')).toEqual([])
    expect(monthlyPreview('1899-12-01')).toEqual([])
    expect(monthlyPreview('9999-11-01')).toEqual([])
    expect(monthlyPreview('9999-10-31')).toEqual(['9999-10-31', '9999-11-30', '9999-12-31'])
    expect(monthlyPreview('2026-12-30')).toEqual(['2026-12-30', '2027-01-30', '2027-02-28'])
  })

  it('groups missed dates by schedule and totals today through day 45 separately, in centavos', () => {
    const streaming = schedule('Movies', '2026-11-01', [
      ['2026-11-01', 499.95], ['2026-12-01', 549], ['2027-01-01', 549], ['2027-02-01', 549],
    ])
    streaming.occurrences.reverse()
    const result = summarizeRecurring([
      schedule('Later', '2027-04-30', []),
      schedule('Power', '2027-02-15', [['2027-02-15', 0.1]]),
      schedule('Phone', '2027-02-16', [['2027-02-16', 200]]),
      streaming,
    ], '2027-01-01')

    expect(result.overdue).toEqual({ count: 2, centavos: 104895n })
    expect(result.upcoming).toEqual({ count: 3, centavos: 109810n })
    expect(result.rows.map(row => row.dueDate)).toEqual(['2026-11-01', '2027-02-15', '2027-02-16', '2027-04-30'])
    expect(result.rows[0]).toMatchObject({ amount: 499.95, overdueCount: 2 })
    expect(streaming.occurrences[0].dueDate).toBe('2027-02-01')
  })

  it('keeps valid centavos and rejects amounts outside the PHP contract before saving', () => {
    const fields = {
      name: '  Cinema pass  ', categoryId: 'bills', startDate: '2028-01-31', note: '   ', reminderDays: 'off',
    }
    const parse = (amount: string) => recurringFormSchema.safeParse({ ...fields, amount })
    expect(parse('549.00').data).toMatchObject({ amount: 549, name: 'Cinema pass', note: null, reminderDays: null })
    expect(parse('0.01').data?.amount).toBe(0.01)
    expect(parse('999999999999.99').data?.amount).toBe(999999999999.99)
    for (const amount of ['', '0', '-5', '3.004', '1e2', '1000000000000.00']) {
      expect(parse(amount).success, amount).toBe(false)
    }
  })

  it('formats centavos accurately for small, standard, and large PHP totals', () => {
    expect(formatCentavos(0n)).toBe('₱0.00')
    expect(formatCentavos(54900n)).toBe('₱549.00')
    expect(formatCentavos(104895n)).toBe('₱1,048.95')
    expect(formatCentavos(1234567890n)).toBe('₱12,345,678.90')
    expect(formatCentavos(99999999999999n)).toBe('₱999,999,999,999.99')
  })

  it('formats reminder lead times and off states clearly', () => {
    expect(reminderLabel(null)).toBe('Off')
    expect(reminderLabel(0)).toBe('On the due date')
    expect(reminderLabel(1)).toBe('1 day before')
    expect(reminderLabel(3)).toBe('3 days before')
  })

  it('previews weekly, quarterly, yearly and custom cadences from the first date', () => {
    expect(previewDates(terms('2027-02-26', { intervalUnit: 'week' }))).toEqual(['2027-02-26', '2027-03-05', '2027-03-12'])
    expect(previewDates(terms('2027-11-30', { intervalCount: 3 }))).toEqual(['2027-11-30', '2028-02-29', '2028-05-30'])
    expect(previewDates(terms('2028-02-29', { intervalUnit: 'year' }))).toEqual(['2028-02-29', '2029-02-28', '2030-02-28'])
    expect(previewDates(terms('2027-01-15', { intervalCount: Number.NaN }))).toEqual([])
    expect(cadenceLabel({ intervalUnit: 'week', intervalCount: 2 })).toBe('Every 2 weeks')
  })

  it('stops the preview and names the last payment at an end date or payment count', () => {
    expect(previewDates(terms('2027-01-31', { endDate: '2027-02-28' }))).toEqual(['2027-01-31', '2027-02-28'])
    expect(planEnd(terms('2027-01-31', { endDate: '2027-03-30' }))).toEqual({ count: 2, date: '2027-02-28' })
    expect(planEnd(terms('2027-01-31', { installmentCount: 12 }))).toEqual({ count: 12, date: '2027-12-31' })
    expect(planEnd(terms('2027-06-30', { installmentCount: 12 }), 6)).toEqual({ count: 7, date: '2027-12-30' })
    expect(planEnd(terms('2027-06-30', { installmentCount: 3 }), 6)).toBeNull()
    expect(planEnd(terms('2027-01-31'))).toBeNull()
  })

  it('never plans more than the remaining debt across open installments', () => {
    const plan: RecurringSchedule = {
      ...schedule('Loan', '2027-01-01', [['2027-01-01', 1000], ['2027-02-01', 1000], ['2027-03-01', 1000]]),
      debtId: 'debt', debt: { providerName: 'Atome', outstandingAmount: 1400.1, status: 'outstanding' },
    }
    plan.occurrences[0].paidAmount = 250
    expect(openObligations(plan).map(item => item.remaining)).toEqual([750, 650.1])
    expect(openObligations({ ...plan, debt: { ...plan.debt!, outstandingAmount: 0, status: 'paid' } })).toEqual([])
    expect(openObligations({ ...plan, debt: { ...plan.debt!, status: 'archived' } })).toEqual([])
  })

  it('keeps payments due before a pause open and drops them when cancelled', () => {
    const plan = schedule('Gym', '2027-01-01', [['2027-01-01', 549], ['2027-02-01', 549], ['2027-03-01', 549]])
    plan.occurrences[0].status = 'paid'
    const due = (value: RecurringSchedule) => openObligations(value).map(item => item.occurrence.dueDate)
    expect(due(plan)).toEqual(['2027-02-01', '2027-03-01'])
    expect(due({ ...plan, status: 'paused', pausedOn: '2027-02-10' })).toEqual(['2027-02-01'])
    expect(due({ ...plan, status: 'cancelled' })).toEqual([])
  })

  it('requires the fields that match the schedule kind, cadence and ending', () => {
    const base = { name: 'Plan', amount: '549', startDate: '2027-01-31', note: '', reminderDays: '3' }
    const issues = (values: object) => recurringFormSchema.safeParse({ ...base, ...values }).error?.issues.map(issue => issue.path[0])
    expect(issues({})).toEqual(['categoryId'])
    expect(issues({ kind: 'debt' })).toEqual(['debtId'])
    expect(issues({ categoryId: 'a', frequency: 'custom', customCount: '0' })).toEqual(['customCount'])
    expect(issues({ categoryId: 'a', ends: 'count', installmentCount: '1.5' })).toEqual(['installmentCount'])
    expect(issues({ categoryId: 'a', ends: 'date', endDate: '2027-01-30' })).toEqual(['endDate'])
    expect(recurringFormSchema.parse({
      ...base, kind: 'debt', categoryId: 'stale', debtId: 'debt', frequency: 'quarterly', ends: 'count', installmentCount: '4', endDate: '2020-01-01',
    })).toMatchObject({ categoryId: null, debtId: 'debt', intervalUnit: 'month', intervalCount: 3, installmentCount: 4, endDate: null })
  })
})
