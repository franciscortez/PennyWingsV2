import { Building2, Clock, CreditCard, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react'
import { AppButton } from '@/shared/ui/Button'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { figure, sectionTitle, surface, surfaceNested, textMuted } from '@/shared/ui/surfaces'
import type { DashboardMonthlyStats } from '@/features/dashboard/model/dashboard.types'

type CardsSectionProps = { loading: boolean; monthlyStats: DashboardMonthlyStats; savingsRate: number; totalBalance: number }
const currency = new Intl.NumberFormat('en-PH', { currency: 'PHP', minimumFractionDigits: 2, style: 'currency' })
const compactCurrency = new Intl.NumberFormat('en-PH', { currency: 'PHP', maximumFractionDigits: 0, style: 'currency' })

export function CardsSection({ loading, monthlyStats, savingsRate, totalBalance }: CardsSectionProps) {
  return (
    <section aria-label="Financial overview" className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-3 lg:gap-6">
      <article className="relative min-w-0 overflow-hidden rounded-[1.75rem] bg-[linear-gradient(155deg,var(--color-pink-700),var(--color-pink-900))] p-5 text-white shadow-wing-lg ring-1 ring-inset ring-white/15 sm:p-8 lg:col-span-2">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
            <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-semibold tracking-tight text-white/95">Total Net Worth</h2>
        </div>
        <p data-dashboard-balance className="mb-7 min-w-0 text-[clamp(1.75rem,5vw,3.5rem)] font-semibold leading-[1.05] tracking-[-0.03em]">
          <FormattedFigure value={loading ? 'Loading...' : currency.format(totalBalance)} />
        </p>
        <div className="grid gap-5 border-t border-white/20 pt-5 sm:grid-cols-2">
          <MoneyMetric icon={TrendingUp} iconSurface="bg-emerald-100/95 text-emerald-900" label="Monthly Income" loading={loading} value={monthlyStats.income} />
          <MoneyMetric icon={TrendingDown} iconSurface="bg-pink-100/95 text-pink-900" label="Monthly Expenses" loading={loading} value={monthlyStats.expenses} />
        </div>
      </article>
      <article className={`${surface} flex min-w-0 flex-col p-5 sm:p-6`}>
        <h2 className={`${sectionTitle} mb-5`}>Pulse Report</h2>
        <div className={`${surfaceNested} mb-5 p-4 sm:p-5`}>
          <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
            <p className={`text-xs font-semibold uppercase tracking-[0.06em] ${textMuted}`}>Savings Rate</p>
            <p className={`${figure} text-2xl font-semibold tracking-[-0.02em] text-pink-800 dark:text-pink-300`}>{loading ? '...' : `${savingsRate}%`}</p>
          </div>
          <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/80">
            <div className="h-full rounded-full bg-pink-700 transition-[width] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none dark:bg-pink-400" style={{ width: `${Math.min(100, Math.max(0, savingsRate))}%` }} />
          </div>
        </div>
        <div className="mt-auto grid gap-2.5 min-[360px]:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <AppButton to="/accounts" variant="secondary" className="min-w-0 transition-[border-color,transform] gap-2 px-3 sm:px-4 motion-reduce:transform-none motion-reduce:transition-none"><CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />Accounts</AppButton>
          <AppButton to="/transactions" variant="secondary" className="min-w-0 transition-[border-color,transform] gap-2 px-3 sm:px-4 motion-reduce:transform-none motion-reduce:transition-none"><Clock className="h-4 w-4 shrink-0" aria-hidden="true" />Activity</AppButton>
        </div>
      </article>
    </section>
  )
}

function MoneyMetric({ icon: Icon, iconSurface, label, loading, value }: { icon: LucideIcon; iconSurface: string; label: string; loading: boolean; value: number }) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-center gap-2">
        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${iconSurface}`}>
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <p className="text-xs font-medium text-white/85">{label}</p>
      </div>
      <p className="text-xl font-semibold leading-tight tracking-[-0.02em] sm:text-2xl">
        <FormattedFigure value={loading ? 'Loading...' : compactCurrency.format(value)} />
      </p>
    </div>
  )
}
