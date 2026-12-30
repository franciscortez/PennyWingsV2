import { reportCurrency } from '@/shared/lib/currency'
import { formatDate } from '@/shared/lib/date'
import { getDueUrgency } from '@/shared/lib/financialDate'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'

export function Money({ amount }: { amount: number }) {
  const value = reportCurrency.format(amount)
  return value.includes(',') ? <FormattedFigure value={value} /> : value
}

export function DueDate({ date }: { date: string }) {
  return <time dateTime={date}>{formatDate(date)}</time>
}

export function DueBadge({ date, today }: { date: string, today: string }) {
  const urgency = getDueUrgency(date, today)
  if (!urgency || urgency.status === 'future') return null
  const days = Math.abs(urgency.days)
  const unit = days === 1 ? 'day' : 'days'
  return (
    <span className="recurring-history-badge" data-tone={urgency.status === 'overdue' ? 'overdue' : 'soon'}>
      {urgency.status === 'overdue' ? `${days} ${unit} overdue`
        : urgency.status === 'today' ? 'Due today' : `Due in ${days} ${unit}`}
    </span>
  )
}
