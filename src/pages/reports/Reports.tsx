import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router'

import { useAuth } from '@/features/auth'
import { reportMonth } from '@/shared/config/navigation-state'
import { OfflineDataState } from '@/shared/ui/OfflineDataState'
import { useUnavailableOfflineData } from '@/shared/hooks/useUnavailableOfflineData'
import { useErrorAlert } from '@/shared/hooks/useErrorAlert'
import {
  AccountSnapshotSection,
  CashFlowOverviewSection,
  CategoryAllocationSection,
  ReportsHeader,
  ReportsSkeleton,
  ReportSummarySection,
  currentMonthInput,
  formatReportMonth,
  toReportMonth,
  useReportsData,
} from '@/features/reports'
import '@/styles/finance.css'
import './reports.css'

export default function Reports() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedMonth = reportMonth(searchParams.get('month'), currentMonthInput())
  useEffect(() => {
    if (searchParams.get('month') === selectedMonth) return
    setSearchParams((current) => { const next = new URLSearchParams(current); next.set('month', selectedMonth); return next }, { replace: true })
  }, [searchParams, selectedMonth, setSearchParams])
  const setSelectedMonth = (month: string) => setSearchParams((current) => {
    const next = new URLSearchParams(current)
    next.set('month', reportMonth(month, currentMonthInput()))
    return next
  })
  const { error, loading, reports, hasLoadedData } = useReportsData(user?.id)
  const unavailable = useUnavailableOfflineData(hasLoadedData)
  useErrorAlert(error)
  const selectedReport = useMemo(
    () =>
      reports.find(
        (report) => report.reportMonth === toReportMonth(selectedMonth),
      ) ?? null,
    [reports, selectedMonth],
  )

  if (unavailable) return <OfflineDataState />
  if (loading) return <ReportsSkeleton />

  return (
    <div className="app-design reports-design">
      <ReportsHeader onMonthChange={setSelectedMonth} selectedMonth={selectedMonth} />
      {error && !hasLoadedData ? (
        <section role="alert" className="report-panel report-message">
          <h2>Reports are unavailable</h2>
          <p>Check your connection and try again.</p>
          <button type="button" onClick={() => window.location.reload()}>Reload reports</button>
        </section>
      ) : selectedReport ? (
        <div className="report-layout">
          <div className="report-column">
            <ReportSummarySection report={selectedReport} />
            <CashFlowOverviewSection report={selectedReport} />
          </div>
          <div className="report-column">
            <CategoryAllocationSection report={selectedReport} />
            <AccountSnapshotSection report={selectedReport} />
          </div>
        </div>
      ) : (
        <section className="report-panel report-message" role="status">
          <h2>No report for {formatReportMonth(toReportMonth(selectedMonth))}</h2>
          <p>Automatic reports begin with your first account or transaction. Choose another month to see its report.</p>
        </section>
      )}
    </div>
  )
}
