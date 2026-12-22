import type { CSSProperties } from 'react'
import { ReceiptText, Target } from 'lucide-react'

import { textMuted } from '@/shared/ui/surfaces'
import type { MonitoringTab } from '@/workflows/financial-cache/monitoring.keys'

type MonitoringTabsProps = {
  activeTab: MonitoringTab
  budgetCount: number
  goalCount: number
  onChange: (tab: MonitoringTab) => void
}

const tabs = [
  { id: 'budgets', label: 'Budgets', icon: ReceiptText },
  { id: 'goals', label: 'Goals', icon: Target },
] as const

export function MonitoringTabs({
  activeTab,
  budgetCount,
  goalCount,
  onChange,
}: MonitoringTabsProps) {
  const activeIndex = activeTab === 'goals' ? 1 : 0

  return (
    <section
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      aria-label="Monitoring views"
    >
      <div
        className="relative grid w-full grid-cols-2 rounded-full bg-slate-900/[0.045] p-1 sm:w-64 dark:bg-white/[0.07]"
        style={{ '--monitoring-tab-index': activeIndex } as CSSProperties}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/2)] rounded-full bg-white shadow-[0_1px_3px_rgb(15_23_42/0.12),0_1px_2px_rgb(15_23_42/0.06)] transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none dark:bg-slate-800 dark:shadow-none"
          style={{ transform: 'translateX(calc(var(--monitoring-tab-index) * 100%))' }}
        />
        {tabs.map((tab) => {
          const selected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              aria-pressed={selected}
              className={`relative z-10 flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-colors active:scale-[0.98] motion-reduce:transform-none sm:text-sm ${
                selected
                  ? 'text-slate-950 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <tab.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>
      <p className={`text-xs font-medium sm:text-sm ${textMuted}`}>
        {activeTab === 'budgets'
          ? `${budgetCount} spending limit${budgetCount === 1 ? '' : 's'}`
          : `${goalCount} savings target${goalCount === 1 ? '' : 's'}`}
      </p>
    </section>
  )
}
