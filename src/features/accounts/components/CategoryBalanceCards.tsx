import { Building2, HandCoins, Banknote, Wallet } from 'lucide-react'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import type { AccountKind } from '@/features/accounts/model/accounts.types'

type CategoryBalanceCardsProps = {
  bankBalance: number
  cashBalance: number
  lentBalance: number
  counts?: Record<AccountKind, number>
  loading: boolean
  walletBalance: number
}

const currency = new Intl.NumberFormat('en-PH', {
  currency: 'PHP',
  minimumFractionDigits: 2,
  style: 'currency',
})

const categories = [
  { icon: Building2, id: 'card', label: 'Banks' },
  { icon: Wallet, id: 'wallet', label: 'E-Wallets' },
  { icon: Banknote, id: 'cash', label: 'Cash' },
  { icon: HandCoins, id: 'lent', label: 'Lent' },
] as const

export function CategoryBalanceCards({ bankBalance, cashBalance, counts, lentBalance, loading, walletBalance }: CategoryBalanceCardsProps) {
  const balanceMap: Record<AccountKind, number> = {
    card: bankBalance,
    cash: cashBalance,
    lent: lentBalance,
    wallet: walletBalance,
  }

  return (
    <section aria-label="Balances by account category" className="account-categories">
      {categories.map(({ icon: Icon, id, label }) => (
        <article key={id}>
          <h3>
            <Icon size={17} aria-hidden="true" />
            <span>{label}{counts ? ` (${counts[id]})` : ''}</span>
          </h3>
          <p data-account-category={id}>
            {loading ? '…' : <FormattedFigure value={currency.format(balanceMap[id])} />}
          </p>
        </article>
      ))}
    </section>
  )
}
