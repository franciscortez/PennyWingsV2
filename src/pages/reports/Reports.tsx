import { useSearchParams } from 'react-router'
import { reportMonth } from '@/shared/config/navigation-state'
import { FileChartColumn } from 'lucide-react'
import { useEffect, useMemo } from 'react'

import { useAuth } from '@/features/auth'
import { OfflineDataState } from '@/shared/ui/OfflineDataState'
import { useUnavailableOfflineData } from '@/shared/hooks/useUnavailableOfflineData'
import { useErrorAlert } from '@/shared/hooks/useErrorAlert'
import { useReportsData } from '@/features/reports'
import {
  AccountSnapshotSection,
  CashFlowOverviewSection,
  CategoryAllocationSection,
  ReportsHeader,
  ReportsSkeleton,
  ReportSummarySection,
} from '@/features/reports'
import {
  currentMonthInput,
  formatReportMonth,
  toReportMonth,
} from '@/features/reports'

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
  if (loading) {
    return (
      <>
        <ReportsSkeleton />
      </>
    )
  }

  return (
    <>
      <div className="app-design min-w-0 space-y-8 pb-20">
        <ReportsHeader
          onMonthChange={setSelectedMonth}
          selectedMonth={selectedMonth}
        />

        {selectedReport ? (
          <>
            <ReportSummarySection report={selectedReport} />
            <section className="grid grid-cols-1 gap-7 xl:grid-cols-5">
              <div className="min-w-0 xl:col-span-3">
                <CashFlowOverviewSection report={selectedReport} />
              </div>
              <div className="min-w-0 xl:col-span-2">
                <CategoryAllocationSection report={selectedReport} />
              </div>
            </section>
            <AccountSnapshotSection report={selectedReport} />
          </>
        ) : (
          <EmptyReport month={toReportMonth(selectedMonth)} />
        )}
      </div>
    </>
  )
}

function EmptyReport({
  month,
}: {
  month: string
}) {
  return (
    <section className="rounded-[2rem] border border-pink-100 bg-white px-6 py-14 text-center md:px-10 dark:border-slate-800 dark:bg-slate-900">
      <div className="relative">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-[1.75rem] bg-pink-50 text-pink-700 dark:bg-slate-850 dark:text-pink-400">
          <FileChartColumn className="h-10 w-10" aria-hidden="true" />
        </span>
        <h2 className="mt-6 text-2xl font-semibold tracking-tighter text-slate-950 dark:text-white md:text-3xl">
          No report for {formatReportMonth(month)}
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-sm font-medium leading-relaxed text-slate-600 dark:text-slate-400">
          Automatic reports begin with your first account or transaction.
          There is nothing to calculate for this earlier month.
        </p>
      </div>
    </section>
  )
}
