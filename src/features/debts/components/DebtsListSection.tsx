import { useMemo, useRef, useState } from 'react'
import { Plus, Search } from 'lucide-react'

import { DebtRow } from '@/features/debts/components/DebtRow'
import { debtTypeLabels } from '@/features/debts/lib/debtTypeLabels'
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

const typeOptions = [
  { id: 'all', label: 'All Types' },
  { id: 'bnpl', label: 'BNPL' },
  { id: 'credit_card', label: debtTypeLabels.credit_card },
  { id: 'personal_loan', label: debtTypeLabels.personal_loan },
  { id: 'other', label: 'Other' },
] as const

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

  const filteredDebts = useMemo(() => {
    return debts
      .filter((debt) => {
        if (debt.status !== activeTab) return false
        if (typeFilter !== 'all' && debt.debtType !== typeFilter) return false

        if (searchQuery.trim()) {
          const query = searchQuery.trim().toLowerCase()
          const matchesProvider = debt.providerName.toLowerCase().includes(query)
          const matchesNote = debt.note?.toLowerCase().includes(query) ?? false
          const matchesType = debt.debtType.includes(query)
            || debtTypeLabels[debt.debtType].toLowerCase().includes(query)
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

  const filtering = searchQuery.trim() || typeFilter !== 'all'
  const canCreate = activeTab === 'outstanding' && !filtering
  return (
    <section aria-label="Debts list" className="debt-list">
      <div className="debt-controls">
        <div className="debt-status">
          {statusTabs.map(tab => (
            <button
              key={tab.id}
              ref={tab.id === 'archived' ? archivedTabRef : undefined}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={activeTab === tab.id}
            >
              <span>{tab.label}</span><span>{counts[tab.id]}</span>
            </button>
          ))}
        </div>
        <search>
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            name="debt-search"
            autoComplete="off"
            aria-label="Search debts"
            placeholder="Search debts..."
            value={searchQuery}
            onChange={event => setSearchQuery(event.target.value)}
          />
        </search>
        <div className="debt-type" role="radiogroup" aria-label="Filter by debt type">
          {typeOptions.map(({ id, label }) => (
            <label key={id}>
              <input
                type="radio"
                name="debt-type"
                value={id}
                checked={typeFilter === id}
                onChange={() => setTypeFilter(id)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      {filteredDebts.length === 0 ? (
        <div className="debt-notice">
          <h2 aria-live="polite">
            {filtering ? 'No matching debts found' : canCreate ? 'No active debts'
              : activeTab === 'paid' ? 'No settled debts' : 'No archived debts'}
          </h2>
          <p>
            {filtering ? 'Try another provider, note or debt type.'
              : canCreate ? 'Add a balance to track purchases and repayments.'
                : activeTab === 'paid' ? 'Fully repaid debts will appear here.' : 'Debts you archive will appear here.'}
          </p>
          {canCreate && (
            <button type="button" className="debt-primary" onClick={onAddDebt}>
              <Plus size={17} aria-hidden="true" />Add your first debt
            </button>
          )}
        </div>
      ) : (
        <div className="debt-ledger">
          <table aria-label="Debts" role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th scope="col">Debt</th>
                <th scope="col">Outstanding</th>
                <th scope="col">Paid / Total</th>
                <th scope="col">Due</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {filteredDebts.map(debt => (
                <DebtRow
                  key={debt.id}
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
