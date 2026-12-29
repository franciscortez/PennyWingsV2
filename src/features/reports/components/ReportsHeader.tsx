import { ReportMonthPicker } from '@/features/reports/components/ReportMonthPicker'

type ReportsHeaderProps = { onMonthChange: (month: string) => void; selectedMonth: string }

export function ReportsHeader({ onMonthChange, selectedMonth }: ReportsHeaderProps) {
  return (
    <header className="report-header">
      <div>
        <h1>Reports</h1>
        <p>Updates automatically</p>
      </div>
      <ReportMonthPicker value={selectedMonth} onChange={onMonthChange} />
    </header>
  )
}
