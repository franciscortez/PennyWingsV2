export const FINANCIAL_TIME_ZONE = 'Asia/Manila'

const millisecondsPerDay = 86_400_000
const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: FINANCIAL_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

export function getFinancialClock(now = new Date()) {
  const { year, month, day, hour, minute, second } = Object.fromEntries(
    formatter.formatToParts(now).map(({ type, value }) => [type, value]),
  )
  const elapsed = ((Number(hour) * 60 + Number(minute)) * 60 + Number(second)) * 1000
    + now.getUTCMilliseconds()

  return {
    date: `${year}-${month}-${day}`,
    msUntilMidnight: millisecondsPerDay - elapsed,
  }
}

function calendarDay(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null
  return date.getTime() / millisecondsPerDay
}

export type DueUrgency = {
  status: 'overdue' | 'today' | 'upcoming' | 'future'
  days: number
}

export function getDueUrgency(dueDate: string | null, today: string): DueUrgency | null {
  if (!dueDate) return null

  const dueDay = calendarDay(dueDate)
  const currentDay = calendarDay(today)
  if (dueDay === null || currentDay === null) return null

  const days = dueDay - currentDay
  const status = days < 0 ? 'overdue' : days === 0 ? 'today' : days <= 3 ? 'upcoming' : 'future'
  return { days, status }
}
