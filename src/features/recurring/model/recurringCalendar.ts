import { z } from 'zod'

import { getDueUrgency } from '@/shared/lib/financialDate'
import type { RecurringSchedule } from './recurring.types'

export const upcomingDays = 45

const wholeNumberFormatter = new Intl.NumberFormat('en-PH')

export const firstDueDate = z.iso.date('Enter a valid first due date.')
  .refine(date => date >= '1900-01-01' && date <= '9999-10-31', 'Choose a date between 1900 and October 9999.')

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

export function monthlyPreview(anchor: string) {
  if (!firstDueDate.safeParse(anchor).success) return []
  const [year, month, day] = anchor.split('-').map(Number)

  const dates: string[] = []
  for (let offset = 0; offset < 3; offset++) {
    const date = new Date(Date.UTC(year, month + offset, 0))
    if (date.getUTCFullYear() > 9999) break
    date.setUTCDate(Math.min(day, date.getUTCDate()))
    dates.push(date.toISOString().slice(0, 10))
  }
  return dates
}

export function summarizeRecurring(schedules: RecurringSchedule[], today: string) {
  const overdue = { count: 0, centavos: 0n }
  const upcoming = { count: 0, centavos: 0n }

  const rows = schedules.map(schedule => {
    let overdueCount = 0
    let earliest = schedule.occurrences[0]
    for (const occurrence of schedule.occurrences) {
      if (occurrence.dueDate < earliest.dueDate) earliest = occurrence
      const urgency = getDueUrgency(occurrence.dueDate, today)
      if (!urgency || urgency.days > upcomingDays) continue
      const total = urgency.status === 'overdue' ? overdue : upcoming
      if (total === overdue) overdueCount++
      total.count++
      total.centavos += BigInt(Math.round(occurrence.amount * 100))
    }
    return {
      schedule,
      dueDate: earliest?.dueDate ?? schedule.startDate,
      amount: earliest?.amount ?? schedule.amount,
      overdueCount,
    }
  })

  rows.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.schedule.name.localeCompare(b.schedule.name))
  return { rows, overdue, upcoming }
}
