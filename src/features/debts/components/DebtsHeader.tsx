import { Plus } from 'lucide-react'

export function DebtsHeader({ onAddDebt }: { onAddDebt: () => void }) {
  return (
    <header className="debt-header">
      <h2>Debts</h2>
      <button type="button" className="debt-primary" onClick={onAddDebt}>
        <Plus size={18} aria-hidden="true" />Add Debt
      </button>
    </header>
  )
}
