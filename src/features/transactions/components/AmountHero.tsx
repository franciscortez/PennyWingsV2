import type { CSSProperties, Ref } from 'react'

import { MoneyInput } from '@/shared/ui/MoneyInput'
import { formatMoneyInput } from '@/shared/lib/moneyInput'

type AmountHeroProps = {
  error?: string
  errorId: string
  inputRef?: Ref<HTMLInputElement>
  onValueChange: (value: string) => void
  value: string
}

/**
 * The amount as the form's headline: a large monospaced figure with the peso
 * sign hung beside it. It is still a real text input underneath, so typing,
 * pasting and assistive technology behave exactly as in any other field.
 */
export function AmountHero({
  error,
  errorId,
  inputRef,
  onValueChange,
  value,
}: AmountHeroProps) {
  const formatted = formatMoneyInput(value)
  const digits = Math.max(formatted.length, 4)

  return (
    <div className="txn-amount">
      <label htmlFor="transaction-amount" className="txn-label">Amount</label>
      <div
        className="txn-amount-field"
        data-invalid={error ? 'true' : undefined}
        style={{ '--amount-length': digits } as CSSProperties}
      >
        <span className="txn-amount-currency" aria-hidden="true">
          ₱
        </span>
        <MoneyInput
          ref={inputRef}
          id="transaction-amount"
          aria-describedby={error ? errorId : undefined}
          aria-invalid={Boolean(error)}
          aria-label="Amount (PHP)"
          autoComplete="off"
          className="txn-amount-input"
          enterKeyHint="done"
          placeholder="0.00"
          value={value}
          onValueChange={onValueChange}
        />
      </div>
      {digits > 22 ? <span className="txn-full-value" aria-hidden="true">₱{formatted}</span> : null}
      {error ? (
        <p id={errorId} role="alert" className="txn-amount-error">
          {error}
        </p>
      ) : null}
    </div>
  )
}
