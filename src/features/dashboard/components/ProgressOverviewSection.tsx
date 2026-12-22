import { ChevronRight, ReceiptText, Target, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { figure, sectionTitle, surface, textMuted } from '@/shared/ui/surfaces'
import type { DashboardProgress } from '@/features/dashboard/model/dashboard.types'

type ProgressOverviewSectionProps = { progress: DashboardProgress }
export function ProgressOverviewSection({ progress }: ProgressOverviewSectionProps) {
  return (
    <section aria-label="Financial progress" className="grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2 lg:gap-6">
      <ProgressCard icon={ReceiptText} label="Manage" title="Budget Status" description="Monitor your category spending limits." progress={progress.budget} suffix="USED" to="/monitoring?tab=budgets" />
      <ProgressCard icon={Target} label="View All" title="Savings Goals" description="Track progress toward your financial dreams." progress={progress.goals} suffix="REACHED" to="/monitoring?tab=goals" accent="emerald" />
    </section>
  )
}
function ProgressCard({ accent = 'pink', description, icon: Icon, label, progress, suffix, title, to }: {
  accent?: 'pink' | 'emerald'; description: string; icon: LucideIcon; label: string; progress: number; suffix: string; title: string; to: string;
}) {
  return (
    <Link to={to} className={`${surface} group block min-w-0 p-5 transition-[border-color,transform] duration-150 hover:border-pink-700/60 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-800 sm:p-6 dark:hover:border-pink-400/60 dark:focus-visible:outline-pink-300 motion-reduce:transform-none motion-reduce:transition-none`}>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-3">
        <h2 className={`${sectionTitle} flex items-center gap-2.5`}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-pink-500/10 text-pink-700 dark:bg-pink-400/15 dark:text-pink-300">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          {title}
        </h2>
        <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-pink-700 group-hover:underline sm:text-sm dark:text-pink-300">
          {label}
          <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none" aria-hidden="true" />
        </span>
      </div>
      <p className={`mb-5 text-sm leading-relaxed ${textMuted}`}>{description}</p>
      <div className="flex flex-wrap items-center gap-3">
        <div role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-2 min-w-16 flex-1 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
          <div className={`h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none ${accent === 'emerald' ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-pink-700 dark:bg-pink-400'}`} style={{ width: `${progress}%` }} />
        </div>
        <span className={`${figure} text-xs font-semibold text-slate-900 sm:text-sm dark:text-slate-100`}>{progress}% {suffix}</span>
      </div>
    </Link>
  )
}
