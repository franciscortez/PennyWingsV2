import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

import { formatDate } from '@/shared/lib/date'

const monthLabel = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const weekdays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

type Props = {
  value: string
  today: string
  min: string
  max: string
  onPick: (date: string) => void
}

export function ScheduleCalendar({ value, today, min, max, onPick }: Props) {
  const initial = value || today
  const [cursor, setCursor] = useState(initial < min ? min : initial > max ? max : initial)
  const grid = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    grid.current?.parentElement?.scrollIntoView?.({ block: 'nearest', behavior: 'instant' })
  }, [])
  const month = cursor.slice(0, 7)
  const first = new Date(month + '-01T00:00:00Z')
  const year = first.getUTCFullYear()
  const index = first.getUTCMonth()
  const count = new Date(Date.UTC(year, index + 1, 0)).getUTCDate()

  function move(days: number, months = 0, focus = false) {
    const last = new Date(Date.UTC(year, index + months + 1, 0)).getUTCDate()
    const day = Math.min(Number(cursor.slice(8)), last)
    const next = new Date(Date.UTC(year, index + months, day + days))
    const iso = next.getUTCFullYear() > 9999 ? max : next.toISOString().slice(0, 10)
    setCursor(iso < min ? min : iso > max ? max : iso)
    if (focus) requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus())
  }

  return (
    <div className="schedule-calendar recurring-wide" role="group" aria-label="Choose a due date">
      <div className="schedule-month">
        <button type="button" aria-label="Previous month" disabled={month <= min.slice(0, 7)} onClick={() => move(0, -1)}>
          <ChevronLeft aria-hidden="true" size={20} />
        </button>
        <strong aria-live="polite">{monthLabel.format(first)}</strong>
        <button type="button" aria-label="Next month" disabled={month >= max.slice(0, 7)} onClick={() => move(0, 1)}>
          <ChevronRight aria-hidden="true" size={20} />
        </button>
      </div>
      <div className="schedule-days" ref={grid} onKeyDown={event => {
        const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
        if (event.key in offsets) {
          event.preventDefault()
          move(offsets[event.key], 0, true)
        }
      }}>
        {weekdays.map(day => <span aria-hidden="true" key={day}>{day}</span>)}
        {Array.from({ length: count }, (_, i) => {
          const date = month + '-' + String(i + 1).padStart(2, '0')
          return (
            <button key={date} type="button" aria-label={formatDate(date)}
              aria-pressed={date === value} aria-current={date === today ? 'date' : undefined}
              tabIndex={date === cursor ? 0 : -1} disabled={date < min || date > max}
              style={i === 0 ? { gridColumnStart: first.getUTCDay() + 1 } : undefined}
              onClick={() => onPick(date)}>
              {i + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}
