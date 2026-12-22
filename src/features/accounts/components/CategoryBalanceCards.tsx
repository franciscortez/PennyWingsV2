import { Building2, HandCoins, Banknote, Wallet } from 'lucide-react'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { surface } from '@/shared/ui/surfaces'
import type { AccountKind } from '@/features/accounts/model/accounts.types'

type CategoryBalanceCardsProps = {
  bankBalance: number
  cashBalance: number
  lentBalance: number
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

export function CategoryBalanceCards({ bankBalance, cashBalance, lentBalance, loading, walletBalance }: CategoryBalanceCardsProps) {
  const balanceMap: Record<AccountKind, number> = {
    card: bankBalance,
    cash: cashBalance,
    lent: lentBalance,
    wallet: walletBalance,
  }

  return (
    <section aria-label="Balances by account category" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {categories.map(({ icon: Icon, id, label }) => (
        <article key={id} className={`${surface} flex min-w-0 flex-col justify-between p-4 sm:p-5`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="min-w-0 break-words text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
              {label}
            </h3>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-pink-500/10 text-pink-700 dark:bg-pink-400/15 dark:text-pink-300">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-lg font-semibold leading-snug tracking-[-0.02em] text-slate-950 sm:text-xl dark:text-white" data-account-category={id}>
            {loading ? '...' : <FormattedFigure value={currency.format(balanceMap[id])} />}
          </p>
        </article>
      ))}
    </section>
  )
}
