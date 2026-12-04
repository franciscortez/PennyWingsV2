import { useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { Plus, Search, SlidersHorizontal } from 'lucide-react'

import { AppButton } from '@/shared/ui/Button'
import { fieldInput } from '@/shared/ui/fieldStyles'
import { surface, textMuted } from '@/shared/ui/surfaces'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { DebtRow } from '@/features/debts/components/DebtRow'
import type { Debt, DebtCharge } from '@/features/debts/model/debts.types'

type DebtsListSectionProps = {
  charges?: DebtCharge[]
  debts: Debt[]
  onAddDebt: () => void
  onAddPurchase?: (debt: Debt) => void
  onArchive: (debt: Debt) => void
  onDelete?: (debt: Debt) => Promise<boolean>
  onEdit: (debt: Debt) => void
  onHistory: (debt: Debt) => void
  onPay: (debt: Debt) => void
  onUnarchive: (debt: Debt) => void
}

export function DebtsListSection({
  charges = [],
  debts,
  onAddDebt,
  onAddPurchase,
  onArchive,
  onDelete,
  onEdit,
  onHistory,
  onPay,
  onUnarchive,
}: DebtsListSectionProps) {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab')
  const activeTab = tab === 'paid' || tab === 'archived' ? tab : 'outstanding'
  const searchQuery = searchParams.get('q') ?? ''
  const type = searchParams.get('type')
  const typeFilter = type === 'bnpl' || type === 'credit_card' || type === 'personal_loan' || type === 'other'
    ? type
    : 'all'

  const updateFilter = (key: 'tab' | 'q' | 'type', value: string, defaultValue: string) => {
    const nextParams = new URLSearchParams(searchParams)
    if (value === defaultValue) {
      nextParams.delete(key)
    } else {
      nextParams.set(key, value)
    }
    setSearchParams(nextParams, { replace: true, preventScrollReset: true })
  }
  const compact = useMediaQuery('(max-width: 767px)')
  const showFinancialColumns = useMediaQuery('(min-width: 1024px)')
  const archivedTabRef = useRef<HTMLButtonElement>(null)

  const handleDelete = async (debt: Debt) => {
    if (await onDelete?.(debt) && document.activeElement === document.body) {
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

  const counts = useMemo(() => {
    return {
      archived: debts.filter((d) => d.status === 'archived').length,
      outstanding: debts.filter((d) => d.status === 'outstanding').length,
      paid: debts.filter((d) => d.status === 'paid').length,
    }
  }, [debts])

  const filteredDebts = useMemo(() => {
    return debts
      .filter((debt) => {
        // Tab filter
        if (debt.status !== activeTab) return false

        // Type filter
        if (typeFilter !== 'all' && debt.debtType !== typeFilter) return false

        // Search query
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
        // For outstanding debts, prioritize overdue and due soon debts first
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
    <section aria-label="Debts list" className="space-y-6">
      {/* Controls: Tabs & Search Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Status Tabs */}
        <div className="flex w-full rounded-full border border-pink-100 bg-white p-1 shadow-sm sm:w-auto dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => updateFilter('tab', 'outstanding', 'outstanding')}
            aria-pressed={activeTab === 'outstanding'}
            className={`flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-colors sm:min-h-0 sm:flex-none sm:px-4 ${
              activeTab === 'outstanding'
                ? 'bg-pink-700 text-white shadow-wing dark:bg-pink-600'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <span>Active</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                activeTab === 'outstanding'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {counts.outstanding}
            </span>
          </button>

          <button
            type="button"
            onClick={() => updateFilter('tab', 'paid', 'outstanding')}
            aria-pressed={activeTab === 'paid'}
            className={`flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-colors sm:min-h-0 sm:flex-none sm:px-4 ${
              activeTab === 'paid'
                ? 'bg-pink-700 text-white shadow-wing dark:bg-pink-600'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <span>Settled</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                activeTab === 'paid'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {counts.paid}
            </span>
          </button>

          <button
            type="button"
            onClick={() => updateFilter('tab', 'archived', 'outstanding')}
            ref={archivedTabRef}
            aria-pressed={activeTab === 'archived'}
            className={`flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-colors sm:min-h-0 sm:flex-none sm:px-4 ${
              activeTab === 'archived'
                ? 'bg-pink-700 text-white shadow-wing dark:bg-pink-600'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <span>Archived</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                activeTab === 'archived'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {counts.archived}
            </span>
          </button>
        </div>

        {/* Search & Type Filter */}
        <div className="flex flex-1 flex-wrap items-center gap-2 sm:max-w-md sm:flex-nowrap sm:justify-end">
          <search className="relative min-w-40 flex-1 sm:min-w-0">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              name="debt-search"
              autoComplete="off"
              aria-label="Search debts"
              placeholder="Search debts..."
              value={searchQuery}
              onChange={(e) => updateFilter('q', e.target.value, '')}
              className={fieldInput(false, 'h-11 pl-9 pr-4')}
            />
          </search>

          <div className="relative shrink-0">
            <select
              aria-label="Filter by debt type"
              value={typeFilter}
              onChange={(e) => updateFilter('type', e.target.value, 'all')}
              className={fieldInput(false, 'h-11 px-3 pr-8 font-medium')}
            >
              <option value="all">All Types</option>
              <option value="bnpl">BNPL</option>
              <option value="credit_card">Credit Card</option>
              <option value="personal_loan">Personal Loan</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>
      </div>

      {filteredDebts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[2rem] border border-dashed border-pink-200 bg-white/60 p-12 text-center dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300">
            <SlidersHorizontal size={24} aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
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
        <div className={surface}>
          <table aria-label="Debts" className="w-full table-fixed border-collapse text-sm">
            <thead className={`text-xs ${textMuted}`}>
              <tr>
                <th scope="col" className="px-3 py-3 text-left font-medium sm:px-4">Debt</th>
                <th scope="col" className="w-[34%] px-1.5 py-3 text-right font-medium sm:px-3 md:w-[26%] lg:w-[15%]">Outstanding</th>
                {showFinancialColumns && (
                  <>
                    <th scope="col" className="w-[17%] px-3 py-3 text-right font-medium">Paid / Total</th>
                    <th scope="col" className="w-[15%] px-3 py-3 text-left font-medium">Due</th>
                  </>
                )}
                <th scope="col" className="w-14 py-3 pr-2 text-right font-medium sm:pr-3 md:w-48 xl:w-56">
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
