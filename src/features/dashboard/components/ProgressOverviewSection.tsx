import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import type { DashboardProgress } from '@/features/dashboard/model/dashboard.types'

export function ProgressOverviewSection({ progress }: { progress: DashboardProgress }) {
  return (
    <section aria-label="Financial progress" className="dash-progress">
      <ProgressRow title="Budget Status" value={progress.budget} suffix="used" to="/monitoring?tab=budgets" />
      <ProgressRow title="Savings Goals" value={progress.goals} suffix="reached" to="/monitoring?tab=goals" />
    </section>
  )
}

function ProgressRow({ title, value, suffix, to }: {
  title: string
  value: number
  suffix: string
  to: string
}) {
  return (
    <Link to={to}>
      <div>
        <h2>{title}</h2>
        <span>{value}% {suffix}</span>
      </div>
      <div role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
        <div style={{ width: `${value}%` }} />
      </div>
      <ChevronRight aria-hidden="true" />
    </Link>
  )
}
