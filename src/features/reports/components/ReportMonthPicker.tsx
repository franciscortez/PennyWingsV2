import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef, useState } from 'react'

import { ModalFrame } from '@/shared/ui/ModalFrame'
import {
  currentMonthInput,
  formatReportMonth,
} from '@/features/reports/lib/reportFormat'

type ReportMonthPickerProps = {
  onChange: (month: string) => void
  value: string
}

const months = Array.from({ length: 12 }, (_, monthIndex) => ({
  long: new Intl.DateTimeFormat('en-PH', {
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2024, monthIndex, 1))),
  short: new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2024, monthIndex, 1))),
  value: monthIndex + 1,
}))

const getYear = (month: string) =>
  Number.parseInt(month.slice(0, 4), 10) || new Date().getFullYear()

const toMonthValue = (year: number, month: number) =>
  `${year}-${String(month).padStart(2, '0')}`

export function ReportMonthPicker({
  onChange,
  value,
}: ReportMonthPickerProps) {
  const maximumMonth = currentMonthInput()
  const maximumYear = getYear(maximumMonth)
  const [viewYear, setViewYear] = useState(() => getYear(value))
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  function selectMonth(month: string) {
    setOpen(false)
    onChange(month)
  }

  return (
    <>
      <button
        type="button"
        className="report-period"
        ref={trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={event => {
          event.currentTarget.focus({ preventScroll: true })
          setViewYear(getYear(value))
          setOpen(true)
        }}
      >
        <CalendarDays aria-hidden="true" />
        <span>
          <span className="sr-only">Report period </span>
          {formatReportMonth(`${value}-01`)}
        </span>
        <ChevronDown aria-hidden="true" />
      </button>
      {open && (
        <ModalFrame
          native
          mobilePresentation="sheet"
          title="Choose report month"
          closeLabel="Close month picker"
          returnFocusRef={trigger}
          onClose={() => setOpen(false)}
          panelClassName="report-picker reports-design app-design-modal"
          headerClassName="px-3 pt-3 md:px-3 md:pt-3"
          contentClassName="px-3 pb-3 md:px-3 md:pb-3"
        >
          <div className="report-year">
            <button type="button" aria-label="Previous year" onClick={() => setViewYear(year => year - 1)}>
              <ChevronLeft aria-hidden="true" />
            </button>
            <strong aria-live="polite">{viewYear}</strong>
            <button
              type="button"
              aria-label="Next year"
              disabled={viewYear >= maximumYear}
              onClick={() => setViewYear(year => year + 1)}
            >
              <ChevronRight aria-hidden="true" />
            </button>
          </div>
          <div className="report-months">
            {months.map(month => {
              const monthValue = toMonthValue(viewYear, month.value)
              const selected = monthValue === value
              return (
                <button
                  key={month.value}
                  type="button"
                  disabled={monthValue > maximumMonth}
                  aria-label={`${month.long} ${viewYear}`}
                  aria-pressed={selected}
                  aria-current={monthValue === maximumMonth ? 'date' : undefined}
                  onClick={() => selectMonth(monthValue)}
                >
                  {month.short}
                  {selected && <Check aria-hidden="true" />}
                </button>
              )
            })}
          </div>
          {value !== maximumMonth && (
            <button type="button" className="report-jump" onClick={() => selectMonth(maximumMonth)}>
              Jump to current month
            </button>
          )}
        </ModalFrame>
      )}
    </>
  )
}
