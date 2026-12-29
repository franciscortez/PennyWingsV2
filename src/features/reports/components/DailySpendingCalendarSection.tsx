import { AlertTriangle, CalendarDays, CalendarOff, Receipt, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { formatLongDate, formatShortDate, toDateInputValue } from '@/shared/lib/date'
import { useErrorAlert } from '@/shared/hooks/useErrorAlert'
import {
  categoryBarColors,
  compactReportCurrency,
  microReportCurrency,
  reportCurrency,
} from '@/shared/lib/currency'
import {
  buildCells,
  getCategorySplit,
  getCellLabel,
  getIntensity,
  getStats,
  intensitySteps,
  quietStep,
  weekdays,
} from '@/features/reports/lib/dailySpendingCalendar'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { useUnavailableOfflineData } from '@/shared/hooks/useUnavailableOfflineData'
import { surfaceNested } from '@/shared/ui/surfaces'
import type { CalendarCell } from '@/features/reports/lib/dailySpendingCalendar'
import type { DailySpendingCalendar } from '@/features/reports/model/reports.types'

type DailySpendingCalendarSectionProps = {
  calendar: DailySpendingCalendar
  hasLoadedData?: boolean
  error: string | null
  loading: boolean
  month: string
}

function CalendarStat({
  hint,
  label,
  value,
}: {
  hint?: string
  label: string
  value: string
}) {
  return (
    <div className="dash-stat">
      <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
        {label}
      </p>
      <p className="mt-1 text-base font-semibold text-slate-950 dark:text-slate-100">
        <FormattedFigure value={value} />
      </p>
      {hint ? (
        <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function CalendarGridSkeleton() {
  return (
    <div
      className="motion-safe:animate-pulse grid grid-cols-7 gap-1.5 sm:gap-2"
      aria-busy="true"
      aria-label="Loading daily spending"
    >
      {Array.from({ length: 42 }, (_, cell) => (
        <div
          key={cell}
          className="min-h-12 rounded-xl bg-pink-50 sm:min-h-16 dark:bg-slate-800"
        />
      ))}
    </div>
  )
}

function CalendarNotice({
  description,
  icon: Icon,
  title,
}: {
  description: string
  icon: typeof CalendarDays
  title: string
}) {
  return (
    <div className="flex min-h-56 flex-col items-center justify-center text-center">
      <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-pink-50 text-pink-700 dark:bg-slate-800 dark:text-pink-400">
        <Icon className="h-8 w-8" aria-hidden="true" />
      </span>
      <p className="font-medium text-slate-700 dark:text-slate-300">{title}</p>
      <p className="mt-1 max-w-xs text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        {description}
      </p>
    </div>
  )
}

function DayDetailPanel({
  day,
  onClose,
}: {
  day: CalendarCell
  onClose: () => void
}) {
  const panelRef = useRef<HTMLElement>(null)
  const headline = formatLongDate(day.date)
  const categories = getCategorySplit(day.transactions)
  // Scaled to the biggest category, matching `CategoryAllocationSection`, so
  // the two charts on this page read the same way. The seed keeps a day whose
  // rows all total zero from dividing by zero.
  const maximum = Math.max(...categories.map((category) => category.total), 1)

  // Selecting a day moves focus into the panel so the region is announced and
  // the close control is the next stop for keyboard users.
  useEffect(() => {
    panelRef.current?.focus()
  }, [day.date])

  return (
    <section
      ref={panelRef}
      onKeyDown={event => {
        if (event.key !== 'Escape' || event.defaultPrevented) return
        event.preventDefault()
        onClose()
      }}
      tabIndex={-1}
      role="region"
      aria-label={`Spending on ${headline}`}
      className={`${surfaceNested} min-w-0 p-4 outline-pink-800 xl:col-span-2 dark:outline-pink-300`}
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-full sm:basis-0">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Day detail
          </p>
          <h3 className="mt-1 text-lg font-semibold tracking-tight text-slate-950 dark:text-white">
            {headline}
          </h3>
          <p className="mt-2 text-xl font-semibold text-pink-800 dark:text-pink-400">
            <FormattedFigure value={reportCurrency.format(day.total)} />
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close day details"
          className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full bg-white text-pink-700 hover:bg-pink-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-800 dark:bg-slate-900 dark:text-pink-400 dark:hover:bg-slate-700 dark:focus-visible:outline-pink-300 motion-reduce:transition-none"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {day.transactions.length ? (
        <>
          <div className="space-y-4">
            {categories.map((category, index) => (
              <div key={category.name}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                  <span className="[overflow-wrap:anywhere] text-sm font-medium text-slate-700 dark:text-slate-300">
                    {category.name}
                  </span>
                  <span className="min-w-0 tabular-nums text-sm font-semibold text-slate-950 dark:text-slate-100">
                    <FormattedFigure value={compactReportCurrency.format(category.total)} />
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-white dark:bg-slate-950">
                  <div
                    className={`h-full rounded-full ${categoryBarColors[index % categoryBarColors.length]}`}
                    style={{ width: `${(category.total / maximum) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <ul className="mt-6 space-y-2">
            {day.transactions.map((transaction) => (
              <li
                key={transaction.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[1.25rem] bg-white px-3 py-3 dark:bg-slate-900"
              >
                <span className="min-w-0">
                  <span className="block break-words text-sm font-medium text-slate-800 [overflow-wrap:anywhere] dark:text-slate-200">
                    {transaction.description ||
                      transaction.categoryName ||
                      'Transaction'}
                  </span>
                  <span className="block [overflow-wrap:anywhere] text-xs font-medium text-slate-600 dark:text-slate-400">
                    {[transaction.categoryName, transaction.accountName]
                      .filter(Boolean)
                      .join(' · ') || 'No category'}
                  </span>
                </span>
                <span className="min-w-0 tabular-nums text-sm font-semibold text-slate-950 dark:text-slate-100">
                  <FormattedFigure value={reportCurrency.format(transaction.amount)} />
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="flex min-h-40 flex-col items-center justify-center text-center">
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white text-pink-700 dark:bg-slate-900 dark:text-pink-400">
            <Receipt className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="font-medium text-slate-700 dark:text-slate-300">
            No spending on this day
          </p>
          <p className="mt-1 max-w-xs text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            No expenses recorded for {headline}.
          </p>
        </div>
      )}
    </section>
  )
}

export function DailySpendingCalendarSection({
  calendar,
  hasLoadedData = true,
  error,
  loading,
  month,
}: DailySpendingCalendarSectionProps) {
  const selectedButtonRef = useRef<HTMLButtonElement | null>(null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const today = toDateInputValue()
  const unavailable = useUnavailableOfflineData(hasLoadedData)
  const cells = buildCells(month, calendar)
  const stats = getStats(cells, today)
  // The calendar owns this query, so it owns the alert. `Reports.tsx` must not
  // pass the same error to `useErrorAlert` again or it would fire twice.
  useErrorAlert(error)
  // Derived rather than reset in an effect: a day from March has no meaning
  // once the picker moves to April, so it is simply not active any more.
  const activeSelection =
    selectedDate?.startsWith(`${month.slice(0, 7)}-`) === true
      ? selectedDate
      : null
  // The grid and panel column spans are fixed rather than conditional. Letting
  // the grid widen while nothing was selected meant every cell resized the
  // moment a day was tapped.
  const selectedDay =
    cells.find((cell) => cell?.date === activeSelection) ?? null

  const closeDay = useCallback(() => {
    setSelectedDate(null)
    selectedButtonRef.current?.focus()
  }, [])

  const toggleDay = (date: string) => {
    setSelectedDate(activeSelection === date ? null : date)
  }

  if (unavailable) return (
    <article className="dashboard-calendar">
      <h2 className="text-xl font-semibold">Daily spending</h2>
      <p className="mt-3 text-slate-600 dark:text-slate-300">Reconnect and refresh your records to load daily spending for this month.</p>
    </article>
  )

  return (
    <article className="dashboard-calendar">
      <div className="dash-calendar-title">
        <h2>Daily Spending</h2>
        {!loading && !error && (
          <p><FormattedFigure value={compactReportCurrency.format(calendar.totalSpent)} /> this month<small>Excludes fees</small></p>
        )}
      </div>

      {!loading && !error && (
        <div className="dash-stats">
          <CalendarStat
            label="Highest day"
            value={
              stats.highest && stats.highest.total > 0
                ? compactReportCurrency.format(stats.highest.total)
                : 'N/A'
            }
            hint={
              stats.highest && stats.highest.total > 0
                ? formatShortDate(stats.highest.date)
                : undefined
            }
          />
          <CalendarStat
            label="Average daily"
            value={
              stats.spent > 0
                ? compactReportCurrency.format(stats.averageDaily)
                : 'N/A'
            }
            hint={
              stats.spent > 0 ? `Across ${stats.elapsedDays} ${stats.elapsedDays === 1 ? 'day' : 'days'}` : undefined
            }
          />
          <CalendarStat
            label="No-spend days"
            value={
              stats.elapsedDays > 0 ? String(stats.noSpendDays) : 'N/A'
            }
            hint={
              stats.elapsedDays > 0
                ? `Of ${stats.elapsedDays} so far`
                : undefined
            }
          />
        </div>
      )}

      {loading ? (
        <CalendarGridSkeleton />
      ) : error ? (
        <CalendarNotice
          icon={AlertTriangle}
          title="Daily spending is unavailable"
          description="Reload to try the calendar again."
        />
      ) : calendar.totalSpent <= 0 ? (
        <CalendarNotice
          icon={CalendarOff}
          title="No spending this month"
          description="Every day is clear. Expenses will fill the calendar as you record them."
        />
      ) : (
        <div className="dash-spending">
          <div className="dash-month">
            <div className="dash-days grid grid-cols-7">
              {weekdays.map((weekday) => (
                <span
                  key={weekday}
                  className="pb-1 text-center text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  {weekday}
                </span>
              ))}

              {cells.map((cell, index) => {
                if (!cell) {
                  return <span key={`blank-${index}`} aria-hidden="true" />
                }

                const selected = cell.date === activeSelection
                const isToday = cell.date === today
                const shortAmount = microReportCurrency.format(cell.total)

                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={event => {
                      selectedButtonRef.current = event.currentTarget
                      toggleDay(cell.date)
                    }}
                    disabled={cell.date > today}
                    className={`calendar-day flex min-w-0 flex-col ${getIntensity(
                      cell.total,
                      calendar.maxDailyTotal,
                    )} ${
                      selected
                        ? ''
                        : isToday
                          ? 'ring-2 ring-pink-700 ring-offset-2 ring-offset-white dark:ring-pink-400 dark:ring-offset-slate-900'
                          : ''
                    } disabled:cursor-not-allowed disabled:bg-transparent disabled:text-slate-600 disabled:ring-0 dark:disabled:text-slate-400`}
                    aria-label={getCellLabel(cell)}
                    aria-current={isToday ? 'date' : undefined}
                    aria-pressed={selected}
                  >
                    <span className="leading-none">
                      {cell.day}
                    </span>
                    {cell.total > 0 && (
                      <>
                        <span className="dash-day-amount" aria-hidden="true">
                          {compactReportCurrency.format(cell.total)}
                        </span>
                        {shortAmount.length <= 5 && (
                          <span className="dash-day-short" aria-hidden="true">{shortAmount}</span>
                        )}
                      </>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="dash-guide">
              <p className="dash-hint">Select a day to see transactions.</p>
              <div className="dash-legend flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Less
                </span>
                <span className="flex items-center gap-1" aria-hidden="true">
                  <span className={`h-3 w-3 rounded-sm ${quietStep}`} />
                  {intensitySteps.map((step) => (
                    <span key={step} className={`h-3 w-3 rounded-sm ${step}`} />
                  ))}
                </span>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  More
                </span>
              </div>
            </div>
          </div>

          {selectedDay && <DayDetailPanel day={selectedDay} onClose={closeDay} />}
        </div>
      )}
    </article>
  )
}
