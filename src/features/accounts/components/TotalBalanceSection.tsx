import { EyeOff } from 'lucide-react'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'

type TotalBalanceSectionProps = {
  cardCount: number
  cashCount: number
  hiddenCount?: number
  lentCount: number
  loading: boolean
  total: number
  walletCount: number
}

const currency = new Intl.NumberFormat('en-PH', {
  currency: 'PHP',
  minimumFractionDigits: 2,
  style: 'currency',
})

export function TotalBalanceSection({ cardCount, cashCount, hiddenCount = 0, lentCount, loading, total, walletCount }: TotalBalanceSectionProps) {
  const totalAccounts = cardCount + walletCount + cashCount + lentCount

  return (
    <article className="account-total">
      <h2><span>Total</span> balance · {loading ? '…' : totalAccounts} visible {totalAccounts === 1 ? 'account' : 'accounts'}</h2>
      <p data-account-total className={currency.format(total).length > 14 ? 'account-long' : undefined}>
        {loading ? 'Loading…' : <FormattedFigure value={currency.format(total)} />}
      </p>
      {hiddenCount > 0 ? (
        <p className="account-hidden">
          <EyeOff size={16} aria-hidden="true" />
          <span>{hiddenCount} hidden excluded · counted on Dashboard</span>
        </p>
      ) : null}
    </article>
  )
}
