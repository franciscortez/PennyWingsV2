import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { ChevronDown, Plus, Search, SlidersHorizontal } from 'lucide-react'

import { AppButton } from '@/shared/ui/Button'
import { textMuted } from '@/shared/ui/surfaces'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { DebtRow } from '@/features/debts/components/DebtRow'
import type { Debt, DebtCharge, DebtStatus, DebtType } from '@/features/debts/model/debts.types'

type DebtsListSectionProps = {
  activeTab?: DebtStatus
  charges?: DebtCharge[]
  debts: Debt[]
  onActiveTabChange?: (tab: DebtStatus) => void
  onAddDebt: () => void
  onAddPurchase?: (debt: Debt) => void
  onArchive: (debt: Debt) => void
  onDelete?: (debt: Debt) => Promise<boolean>
  onEdit: (debt: Debt) => void
  onHistory: (debt: Debt) => void
  onPay: (debt: Debt) => void
  onTypeFilterChange?: (type: DebtType | 'all') => void
  onUnarchive: (debt: Debt) => void
  typeFilter?: DebtType | 'all'
}

const statusTabs: ReadonlyArray<{ id: DebtStatus; label: string }> = [
  { id: 'outstanding', label: 'Active' },
  { id: 'paid', label: 'Settled' },
  { id: 'archived', label: 'Archived' },
]

export function DebtsListSection({
  activeTab: controlledTab,
  charges = [],
  debts,
  onActiveTabChange,
  onAddDebt,
  onAddPurchase,
  onArchive,
  onDelete,
  onEdit,
  onHistory,
  onPay,
  onTypeFilterChange,
  onUnarchive,
  typeFilter: controlledTypeFilter,
}: DebtsListSectionProps) {
  const [localTab, setLocalTab] = useState<DebtStatus>('outstanding')
  const [searchQuery, setSearchQuery] = useState('')
  const [localTypeFilter, setLocalTypeFilter] = useState<DebtType | 'all'>('all')
  const activeTab = controlledTab ?? localTab
  const typeFilter = controlledTypeFilter ?? localTypeFilter
  const setActiveTab = onActiveTabChange ?? setLocalTab
  const setTypeFilter = onTypeFilterChange ?? setLocalTypeFilter
  const compact = useMediaQuery('(max-width: 767px)')
  const showFinancialColumns = useMediaQuery('(min-width: 1024px)')
  const archivedTabRef = useRef<HTMLButtonElement>(null)

  const handleDelete = async (debt: Debt) => {
    if ((await onDelete?.(debt)) && document.activeElement === document.body) {
      archivedTabRef.current?.focus({ preventScroll: true })
    }
  }

  const purchaseCounts = useMemo(() => {
    const byDebt: Record<string, number> = {}
    for (const charge of charges) {
      if (charge.status === 'active') {
        byDebt[charge.debtId] = (byDebt[charge.debtId] ?? 0) + 1
      }
    }
    return byDebt
  }, [charges])

  const counts = useMemo<Record<DebtStatus, number>>(() => {
    return {
      archived: debts.filter((d) => d.status === 'archived').length,
      outstanding: debts.filter((d) => d.status === 'outstanding').length,
      paid: debts.filter((d) => d.status === 'paid').length,
    }
  }, [debts])

  const activeTabIndex = Math.max(
    0,
    statusTabs.findIndex((tab) => tab.id === activeTab),
  )

  const filteredDebts = useMemo(() => {
    return debts
      .filter((debt) => {
        if (debt.status !== activeTab) return false
        if (typeFilter !== 'all' && debt.debtType !== typeFilter) return false

        if (searchQuery.trim()) {
          const query = searchQuery.trim().toLowerCase()
          const matchesProvider = debt.providerName.toLowerCase().includes(query)
          const matchesNote = debt.note?.toLowerCase().includes(query) ?? false
          const matchesType = debt.debtType.toLowerCase().includes(query)
          if (!matchesProvider && !matchesNote && !matchesType) return false
        }

        return true
      })
      .sort((a, b) => {
        if (activeTab === 'outstanding') {
          if (a.dueDate && b.dueDate) {
            return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
          }
          if (a.dueDate) return -1
          if (b.dueDate) return 1
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      })
  }, [debts, activeTab, typeFilter, searchQuery])

  return (
    <section aria-label="Debts list" className="space-y-5">
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="relative grid w-full grid-cols-3 rounded-full bg-slate-900/[0.045] p-1 sm:w-auto sm:min-w-[20.5rem] dark:bg-white/[0.07]"
          style={{ '--debt-tab-index': activeTabIndex } as CSSProperties}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full bg-white shadow-[0_1px_3px_rgb(15_23_42/0.12),0_1px_2px_rgb(15_23_42/0.06)] transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none dark:bg-slate-800 dark:shadow-none"
            style={{ transform: 'translateX(calc(var(--debt-tab-index) * 100%))' }}
          />
          {statusTabs.map((tab) => {
            const selected = activeTab === tab.id
            return (
              <button
                key={tab.id}
                ref={tab.id === 'archived' ? archivedTabRef : undefined}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={selected}
                className={`relative z-10 flex min-h-10 min-w-0 items-center justify-center gap-1 rounded-full px-2 py-1.5 text-xs font-semibold transition-colors active:scale-[0.98] motion-reduce:transform-none sm:gap-1.5 sm:px-4 ${
                  selected
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-geist-mono tabular-nums ${
                    selected
                      ? 'bg-pink-500/12 text-pink-700 dark:bg-pink-400/15 dark:text-pink-300'
                      : 'bg-slate-900/[0.06] text-slate-600 dark:bg-white/[0.08] dark:text-slate-400'
                  }`}
                >
                  {counts[tab.id]}
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-1 flex-wrap items-center gap-2 sm:max-w-md sm:flex-nowrap sm:justify-end">
          <search className="relative min-w-40 flex-1 sm:min-w-0">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              name="debt-search"
              autoComplete="off"
              aria-label="Search debts"
              placeholder="Search debts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-11 w-full rounded-full border border-transparent bg-slate-900/[0.045] pl-9 pr-4 text-sm text-slate-900 placeholder:text-slate-500 transition-[background-color,border-color,box-shadow] hover:bg-slate-900/[0.065] focus:border-pink-600/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink-500/20 dark:bg-white/[0.07] dark:text-slate-100 dark:placeholder:text-slate-400 dark:hover:bg-white/[0.1] dark:focus:border-pink-400/40 dark:focus:bg-slate-900"
            />
          </search>

          <div className="relative shrink-0">
            <select
              aria-label="Filter by debt type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as DebtType | 'all')}
              className="h-11 appearance-none rounded-full border border-transparent bg-slate-900/[0.045] pl-4 pr-9 text-sm font-medium text-slate-800 transition-[background-color,border-color,box-shadow] hover:bg-slate-900/[0.065] focus:border-pink-600/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink-500/20 dark:bg-white/[0.07] dark:text-slate-100 dark:hover:bg-white/[0.1] dark:focus:border-pink-400/40 dark:focus:bg-slate-900"
            >
              <option value="all">All Types</option>
              <option value="bnpl">BNPL</option>
              <option value="credit_card">Credit Card</option>
              <option value="personal_loan">Personal Loan</option>
              <option value="other">Other</option>
            </select>
            <ChevronDown
              size={15}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      {filteredDebts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[1.75rem] border border-dashed border-slate-200/90 bg-white/75 px-6 py-14 text-center backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-500/10 text-pink-700 dark:bg-pink-400/15 dark:text-pink-300">
            <SlidersHorizontal size={22} aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-semibold tracking-tight text-slate-950 dark:text-slate-100">
            {searchQuery.trim() || typeFilter !== 'all'
              ? 'No matching debts found'
              : activeTab === 'outstanding'
                ? 'No active debts'
                : activeTab === 'paid'
                  ? 'No settled debts'
                  : 'No archived debts'}
          </h3>
          <p className={`mt-1 max-w-sm text-sm ${textMuted}`}>
            {searchQuery.trim() || typeFilter !== 'all'
              ? 'Try changing your search terms or filters.'
              : activeTab === 'outstanding'
                ? 'You currently have no outstanding debts recorded.'
                : 'Debts you mark as paid or archive will show up here.'}
          </p>

          {activeTab === 'outstanding' && !searchQuery.trim() && typeFilter === 'all' && (
            <div className="mt-6">
              <AppButton variant="primary" onClick={onAddDebt}>
                <Plus size={16} aria-hidden="true" />
                <span>Add your first debt</span>
              </AppButton>
            </div>
          )}
        </div>
      ) : (
        <div className="pw-glass-card overflow-visible rounded-[1.75rem]">
          <table aria-label="Debts" className="w-full table-fixed border-collapse text-sm">
            <thead>
              <tr className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                <th scope="col" className="px-4 py-3.5 text-left font-semibold sm:px-5">Debt</th>
                <th scope="col" className="w-[34%] px-2 py-3.5 text-right font-semibold sm:px-3 md:w-[26%] lg:w-[18%]">Outstanding</th>
                {showFinancialColumns && (
                  <>
                    <th scope="col" className="w-[17%] px-3 py-3.5 text-right font-semibold">Paid / Total</th>
                    <th scope="col" className="w-[16%] px-3 py-3.5 text-left font-semibold">Due</th>
                  </>
                )}
                <th scope="col" className="w-14 py-3.5 pr-3 text-right font-semibold sm:pr-4 md:w-48 xl:w-56">
                  <span className="sr-only md:not-sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredDebts.map((debt) => (
                <DebtRow
                  key={debt.id}
                  compact={compact}
                  showFinancialColumns={showFinancialColumns}
                  debt={debt}
                  onAddPurchase={onAddPurchase}
                  purchaseCount={purchaseCounts[debt.id]}
                  onPay={onPay}
                  onHistory={onHistory}
                  onEdit={onEdit}
                  onArchive={onArchive}
                  onDelete={onDelete && handleDelete}
                  onUnarchive={onUnarchive}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
