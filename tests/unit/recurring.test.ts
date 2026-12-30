import { describe, expect, it } from 'vitest'

import {
  formatCentavos,
  monthlyPreview,
  recurringFormSchema,
  reminderLabel,
  summarizeRecurring,
  type RecurringSchedule,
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
    occurrences: dues.map(([dueDate, amount], index) => ({
      id: dueDate, scheduleId: name, sequence: index + 1, dueDate, amount, note: null,
    })),
  }
}

describe('monthly recurring payments', () => {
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
})
