import { useId } from 'react'

import { PaymentSourcePicker } from '@/features/transactions'
import { fieldError, fieldHint, fieldLabel } from '@/shared/ui'
import type { usePaymentSource } from '@/features/recurring/hooks/usePaymentSource'
import type { RecurringOptions } from '@/features/recurring/hooks/useRecurringOptions'

type SourceFieldProps = {
  error?: string
  onOpenChange: (open: boolean) => void
  optional?: boolean
  options: RecurringOptions
  requiredAmount?: number
  source: ReturnType<typeof usePaymentSource>
}

export function SourceField({ error, onOpenChange, optional = false, options, requiredAmount, source }: SourceFieldProps) {
  const id = useId()
  const { accounts, sources } = options
  const { choice, selected, setChoice, unavailable } = source
  const cash = sources.find(account => account.kind === 'cash') ?? null

  return (
    <div className="recurring-wide">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <p className={fieldLabel}>Payment source{optional && ' (optional)'}</p>
        {optional && choice && <button type="button" className="recurring-link" onClick={() => setChoice(null)}>Remove source</button>}
      </div>
      {sources.length > 0 && (
        <PaymentSourcePicker
          transactionEntry
          label="Payment source"
          sheetTitle="Payment source"
          unselected={!selected}
          allowCash={Boolean(cash)}
          allowLent={false}
          cardAccounts={sources.filter(account => account.kind === 'card')}
          cardId={selected?.kind === 'card' ? selected.id : ''}
          cashAccount={cash}
          lentAccounts={[]}
          walletAccounts={sources.filter(account => account.kind === 'wallet')}
          walletId={selected?.kind === 'wallet' ? selected.id : ''}
          method={selected?.kind === 'card' ? 'card' : selected?.kind === 'wallet' ? 'ewallet' : 'cash'}
          error={error}
          errorId={`${id}-error`}
          requiredAmount={requiredAmount}
          onChange={(method, account) => setChoice({ id: method === 'cash' ? cash?.id ?? '' : account, card: method === 'card' })}
          onOpenChange={onOpenChange}
        />
      )}
      {unavailable && (
        <p role="alert" className={fieldError}>
          {optional ? 'Choose another source or remove it.' : 'The planned source is unavailable. Choose another source.'}
        </p>
      )}
      {accounts.isPending && <p role="status" className={fieldHint}>Loading accounts…</p>}
      {accounts.isError ? (
        <p role="alert" className={fieldError}>
          Could not load accounts. <button type="button" className="recurring-link" onClick={() => void accounts.refetch()}>Retry</button>
        </p>
      ) : accounts.isSuccess && !sources.length && <p className={fieldHint}>No eligible personal accounts.</p>}
    </div>
  )
}
