import type { Ref } from 'react'

import type { MonitoringTab } from '@/workflows/financial-cache/monitoring.keys'

type MonitoringTabsProps = {
  activeButton?: Ref<HTMLButtonElement>
  activeTab: MonitoringTab
  budgetCount: number
  goalCount: number
  onChange: (tab: MonitoringTab) => void
}

export function MonitoringTabs({ activeButton, activeTab, budgetCount, goalCount, onChange }: MonitoringTabsProps) {
  return (
    <section className="plans-tabs" aria-label="Monitoring views">
      {(['budgets', 'goals'] as const).map(tab => (
        <button
          key={tab}
          ref={activeTab === tab ? activeButton : undefined}
          type="button"
          aria-pressed={activeTab === tab}
          onClick={() => onChange(tab)}
        >
          {tab === 'budgets' ? 'Budgets' : 'Goals'}
          <span aria-hidden="true">{tab === 'budgets' ? budgetCount : goalCount}</span>
        </button>
      ))}
    </section>
  )
}
