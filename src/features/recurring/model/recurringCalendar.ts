import { z } from 'zod'

import { getDueUrgency } from '@/shared/lib/financialDate'
import type { IntervalUnit, RecurringObligation, RecurringSchedule, RecurringTerms } from './recurring.types'

export const upcomingDays = 45

const wholeNumberFormatter = new Intl.NumberFormat('en-PH')
const lastDate = '9999-12-31'

export const firstDueDate = z.iso.date('Enter a valid first due date.')
  .refine(date => date >= '1900-01-01' && date <= '9999-10-31', 'Choose a date between 1900 and October 9999.')

export const toCentavos = (amount: number) => BigInt(Math.round(amount * 100))

export function formatCentavos(centavos: bigint): string {
  const negative = centavos < 0n
  const absolute = negative ? -centavos : centavos
  const whole = absolute / 100n
  const fraction = String(absolute % 100n).padStart(2, '0')
  return `${negative ? '-' : ''}₱${wholeNumberFormatter.format(whole)}.${fraction}`
}

export function reminderLabel(days: number | null): string {
  if (days === null) return 'Off'
  if (days === 0) return 'On the due date'
  return days === 1 ? '1 day before' : `${days} days before`
}

export function cadenceLabel({ intervalCount, intervalUnit }: Pick<RecurringTerms, 'intervalCount' | 'intervalUnit'>) {
  if (intervalUnit === 'week') return intervalCount === 1 ? 'Weekly' : `Every ${intervalCount} weeks`
  if (intervalUnit === 'year') return intervalCount === 1 ? 'Yearly' : `Every ${intervalCount} years`
  if (intervalCount === 3) return 'Quarterly'
  return intervalCount === 1 ? 'Monthly' : `Every ${intervalCount} months`
}

export function recurringDate(anchor: string, unit: IntervalUnit, count: number, periods: number): string | null {
  const [year, month, day] = anchor.split('-').map(Number)
  const date = new Date(0)
  if (unit === 'week') {
    date.setUTCFullYear(year, month - 1, day + periods * count * 7)
  } else {
    const months = month - 1 + periods * count * (unit === 'year' ? 12 : 1)
    date.setUTCFullYear(year, months + 1, 0)
    date.setUTCDate(Math.min(day, date.getUTCDate()))
  }
  if (date.getUTCFullYear() > 9999) return null
  return date.toISOString().slice(0, 10)
}

export function previewDates(terms: RecurringTerms, fromSequence = 1, limit = 3) {
  const { endDate, installmentCount, intervalCount, intervalUnit, startDate } = terms
  if (!firstDueDate.safeParse(startDate).success || !Number.isInteger(intervalCount) || intervalCount < 1 || intervalCount > 99) return []
  const dates: string[] = []
  for (let period = 0; period < limit; period++) {
    if (installmentCount !== null && fromSequence + period > installmentCount) break
    const date = recurringDate(startDate, intervalUnit, intervalCount, period)
    if (!date || date > (endDate ?? lastDate)) break
    dates.push(date)
  }
  return dates
}

export function planEnd(terms: RecurringTerms, fromSequence = 1) {
  const { endDate, installmentCount, intervalCount, intervalUnit, startDate } = terms
  if (endDate === null && installmentCount === null) return null
  if (!previewDates(terms, fromSequence, 1).length) return null
  if (installmentCount !== null) {
    const count = installmentCount - fromSequence + 1
    const date = recurringDate(startDate, intervalUnit, intervalCount, count - 1)
    return date && count <= 1200 ? { count, date } : null
  }
  let low = 0
  let high = 1200
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    const date = recurringDate(startDate, intervalUnit, intervalCount, middle)
    if (date && date <= (endDate ?? lastDate)) low = middle
    else high = middle - 1
  }
  const date = recurringDate(startDate, intervalUnit, intervalCount, low)
  return date && low < 1200 ? { count: low + 1, date } : null
}

export function plannedDebtIds(schedules: RecurringSchedule[]) {
  return new Set(schedules.flatMap(({ debtId, status }) =>
    debtId && (status === 'active' || status === 'paused') ? [debtId] : []))
}

export function openObligations(schedule: RecurringSchedule): RecurringObligation[] {
  let available: number | null = null
  if (schedule.debtId) {
    available = schedule.debt?.status === 'outstanding' ? Math.round(schedule.debt.outstandingAmount * 100) : 0
  }
  const obligations: RecurringObligation[] = []
  const open = schedule.occurrences
    .filter(item => item.status === 'open' && (schedule.status === 'active'
      || (schedule.status === 'paused' && schedule.pausedOn !== null && item.dueDate <= schedule.pausedOn)))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.sequence - b.sequence)
  for (const occurrence of open) {
    let remaining = Math.round(occurrence.amount * 100) - Math.round(occurrence.paidAmount * 100)
    if (available !== null) {
      remaining = Math.min(remaining, available)
      available -= remaining
    }
    if (remaining > 0) obligations.push({ schedule, occurrence, remaining: remaining / 100 })
  }
  return obligations
}

export function scheduleState(schedule: RecurringSchedule) {
  const settled = Boolean(schedule.debtId && schedule.debt && schedule.debt.outstandingAmount <= 0)
  const needsReview = schedule.status === 'completed' && Boolean(schedule.debt && schedule.debt.outstandingAmount > 0)
  const label = needsReview ? 'Finished with debt remaining'
    : schedule.status === 'cancelled' ? 'Cancelled'
      : schedule.status === 'completed' ? 'Completed'
        : settled ? 'Debt settled'
          : schedule.debt?.status === 'archived' ? 'Debt archived'
            : schedule.status === 'paused' ? 'Paused' : null
  return { label, needsReview }
}

export function summarizeRecurring(schedules: RecurringSchedule[], today: string) {
  const overdue = { count: 0, centavos: 0n }
  const upcoming = { count: 0, centavos: 0n }

  const rows = schedules.map(schedule => {
    const obligations = openObligations(schedule)
    let overdueCount = 0
    for (const { occurrence, remaining } of obligations) {
      const urgency = getDueUrgency(occurrence.dueDate, today)
      if (!urgency || urgency.days > upcomingDays) continue
      const total = urgency.status === 'overdue' ? overdue : upcoming
      if (total === overdue) overdueCount++
      total.count++
      total.centavos += toCentavos(remaining)
    }
    const next = obligations.at(0) ?? null
    const latest = schedule.occurrences.reduce((last, item) => item.dueDate > last ? item.dueDate : last, schedule.startDate)
    return {
      schedule,
      next,
      dueDate: next?.occurrence.dueDate ?? latest,
      amount: next?.remaining ?? schedule.amount,
      overdueCount,
    }
  })

  rows.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.schedule.name.localeCompare(b.schedule.name))
  return { rows, overdue, upcoming }
}
