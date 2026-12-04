
import { useAuth } from '@/features/auth'
import { OfflineDataState } from '@/shared/ui/OfflineDataState'
import { useUnavailableOfflineData } from '@/shared/hooks/useUnavailableOfflineData'
import { useDailySpendingData } from '@/features/reports'
import { useDashboardData } from '@/features/dashboard'
import { useErrorAlert } from '@/shared/hooks/useErrorAlert'
import {
  CardsSection,
  DashboardHeader,
  DashboardSkeleton,
  MiniStatsSection,
  ProgressOverviewSection,
} from '@/features/dashboard'
import { DailySpendingCalendarSection } from '@/features/reports'
import { currentMonthInput, toReportMonth } from '@/shared/lib/date'

export default function Dashboard() {
  const { profile, user } = useAuth()
  const {
    accounts,
    error,
    loading,
    hasLoadedData,
    monthlyStats,
    progress,
    totalBalance,
    transactions,
  } = useDashboardData(user?.id)
  // The dashboard is a current-month surface and deliberately has no month
  // picker; `/reports` is where other months are browsed.
  const dashboardMonth = currentMonthInput()
  const {
    calendar,
    loading: dailySpendingLoading,
    hasLoadedData: dailySpendingLoaded,
    error: dailySpendingError,
  } = useDailySpendingData(user?.id, toReportMonth(dashboardMonth))
  // `dailySpendingError` is not alerted here. The calendar section owns that
  // query's alert, so repeating it would show the same toast twice.
  useErrorAlert(error)
  const unavailable = useUnavailableOfflineData(hasLoadedData)

  if (unavailable) return <OfflineDataState />
  if (loading) {
    return (
      <>
        <DashboardSkeleton />
      </>
    )
  }

  const savingsRate =
    monthlyStats.income > 0
      ? Math.round(
          ((monthlyStats.income - monthlyStats.expenses) /
            monthlyStats.income) *
            100,
        )
      : 0
  const profileLabel = profile?.full_name ?? user?.email ?? 'PennyWings User'

  return (
    <>
      <div className="dashboard-design space-y-6 lg:space-y-8">
        <DashboardHeader />

        <CardsSection
          loading={loading}
          monthlyStats={monthlyStats}
          savingsRate={savingsRate}
          totalBalance={totalBalance}
        />
        <ProgressOverviewSection progress={progress} />
        <DailySpendingCalendarSection
          calendar={calendar}
          hasLoadedData={dailySpendingLoaded}
          error={dailySpendingError}
          loading={dailySpendingLoading}
          month={dashboardMonth}
        />
        <MiniStatsSection
          accountCount={accounts.length}
          loading={loading}
          profileLabel={profileLabel}
          transactionCount={transactions.length}
        />
      </div>
    </>
  )
}
