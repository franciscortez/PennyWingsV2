import { Plus } from 'lucide-react'
import type { MonitoringTab } from '@/workflows/financial-cache/monitoring.keys'

type MonitoringHeaderProps = {
  activeTab: MonitoringTab
  onCreateBudget: () => void
  onCreateGoal: () => void
}

export function MonitoringHeader({ activeTab, onCreateBudget, onCreateGoal }: MonitoringHeaderProps) {
  const budgets = activeTab === 'budgets'

  return (
    <header className="plans-header">
      <h1>Budgets &amp; Goals</h1>
      <button type="button" onClick={budgets ? onCreateBudget : onCreateGoal}>
        <Plus size={18} aria-hidden="true" />
        {budgets ? 'New budget' : 'New goal'}
      </button>
    </header>
  )
}
