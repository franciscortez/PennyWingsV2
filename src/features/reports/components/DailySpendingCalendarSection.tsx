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
import { figure, surface, surfaceNested } from '@/shared/ui/surfaces'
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
    <div className={`${surfaceNested} min-w-0 p-4`}>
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

// Holds the panel column open while no day is selected, so tapping a day never
// reflows the grid, and says what the column is for.
function DayDetailPlaceholder() {
  return (
    <div className="hidden rounded-[1.25rem] border border-dashed border-pink-200 p-5 xl:col-span-2 xl:flex xl:flex-col xl:items-center xl:justify-center xl:text-center dark:border-slate-700">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-[1.25rem] bg-pink-50 text-pink-700 dark:bg-slate-800 dark:text-pink-400">
        <CalendarDays className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
        Select a day
      </p>
      <p className="mt-1 max-w-[16rem] text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        Its categories and transactions appear here.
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

  // Same Escape handling `ReportMonthPicker` uses for its month dialog.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  return (
    <section
      ref={panelRef}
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
                  <span className="truncate text-sm font-medium text-slate-700 dark:text-slate-300">
                    {category.name}
                  </span>
                  <span className="font-geist-mono tabular-nums text-sm font-semibold text-slate-950 dark:text-slate-100">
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
                  <span className="block truncate text-xs font-medium text-slate-600 dark:text-slate-400">
                    {[transaction.categoryName, transaction.accountName]
                      .filter(Boolean)
                      .join(' · ') || 'No category'}
                  </span>
                </span>
                <span className="font-geist-mono tabular-nums text-sm font-semibold text-slate-950 dark:text-slate-100">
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
            Nothing left your accounts on {headline}.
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

  // Stable identity, so the panel's Escape listener is registered once rather
  // than torn down and rebuilt on every parent render.
  const closeDay = useCallback(() => {
    setSelectedDate(null)
    selectedButtonRef.current?.focus()
  }, [])

  const toggleDay = (date: string) => {
    setSelectedDate(activeSelection === date ? null : date)
  }

  if (unavailable) return (
    <article className={`${surface} p-6`}>
      <h2 className="text-xl font-semibold">Daily spending</h2>
      <p className="mt-3 text-slate-600 dark:text-slate-300">Reconnect and refresh your records to load daily spending for this month.</p>
    </article>
  )

  return (
    <article className={`${surface} dashboard-calendar min-w-0 p-4 sm:p-6 md:p-8`}>
      <div className="mb-7 flex items-center gap-[12px]">
        <span className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[1.25rem] bg-pink-50 text-pink-700 dark:bg-slate-800 dark:text-pink-400">
          <CalendarDays className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight text-slate-950 dark:text-white">
            Daily Spending
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            <span className={figure}>{compactReportCurrency.format(calendar.totalSpent)}</span> this month
          </p>
        </div>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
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
            stats.spent > 0 ? `Across ${stats.elapsedDays} days` : undefined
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

      {loading ? (
        <CalendarGridSkeleton />
      ) : error ? (
        <CalendarNotice
          icon={AlertTriangle}
          title="Daily spending is unavailable"
          description="The rest of this report is still accurate. Reload to try the calendar again."
        />
      ) : calendar.totalSpent <= 0 ? (
        <CalendarNotice
          icon={CalendarOff}
          title="No spending this month"
          description="Every day is clear. Expenses will fill the calendar as you record them."
        />
      ) : (
        <div className="grid min-w-0 gap-6 xl:grid-cols-5">
          <div className="min-w-0 xl:col-span-3">
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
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

                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={event => { selectedButtonRef.current = event.currentTarget; toggleDay(cell.date) }}
                    disabled={cell.date > today}
                    className={`calendar-day flex min-h-12 min-w-0 flex-col items-start justify-between rounded-xl p-1.5 text-left sm:min-h-16 sm:p-2 ${getIntensity(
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
                    aria-pressed={selected}
                  >
                    <span className="font-geist-mono tabular-nums text-xs font-medium leading-none">
                      {cell.day}
                    </span>
                    {cell.total > 0 ? (
                      <>
                        {/* Compact notation below `sm`, where a cell is about
                            36px wide and the full amount does not fit. */}
                        <span className="w-full truncate font-geist-mono tabular-nums text-[10px] font-medium leading-none sm:hidden">
                          {microReportCurrency.format(cell.total)}
                        </span>
                        <span className="hidden w-full truncate font-geist-mono tabular-nums text-[10px] font-medium leading-none sm:block">
                          {compactReportCurrency.format(cell.total)}
                        </span>
                      </>
                    ) : null}
                  </button>
                )
              })}
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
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

          {selectedDay ? (
            <DayDetailPanel day={selectedDay} onClose={closeDay} />
          ) : (
            <DayDetailPlaceholder />
          )}
        </div>
      )}
    </article>
  )
}
