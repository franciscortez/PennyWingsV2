import { useMemo, useState } from 'react'

import { AppButton } from '@/shared/ui/Button'
import { MoneyInput } from '@/shared/ui/MoneyInput'
import {
  fieldError,
  fieldInput,
  fieldLabel,
  fieldTextarea,
} from '@/shared/ui/fieldStyles'
import { ModalFrame } from '@/shared/ui/ModalFrame'
import './debtMovement.css'
import { toDateInputValue } from '@/shared/lib/date'
import { debtModalPanel } from '@/features/debts/lib/debtStyles'
import { PaymentSourcePicker } from '@/features/transactions'
import type { Account } from '@/features/accounts/model'
import type { Debt, DebtPayMutationValues } from '@/features/debts/model/debts.types'
import type { PaymentMethod } from '@/features/transactions/model'

type PayDebtModalProps = {
  accounts: Account[]
  debt: Debt
  onClose: () => void
  onSubmit: (values: DebtPayMutationValues) => Promise<boolean>
  saving: boolean
}

const currencyFormatter = new Intl.NumberFormat('en-PH', {
  currency: 'PHP',
  minimumFractionDigits: 2,
  style: 'currency',
})

export function PayDebtModal({
  accounts,
  debt,
  onClose,
  onSubmit,
  saving,
}: PayDebtModalProps) {
  const [amountInput, setAmountInput] = useState(String(debt.outstandingAmount))
  const amount = amountInput === '' ? NaN : Number(amountInput)
  const [selectedAccountId, setSelectedAccountId] = useState<string>('')
  const [paymentDate, setPaymentDate] = useState<string>(() => toDateInputValue())
  const [note, setNote] = useState<string>('')
  // While the source picker is open it is the only dialog on screen.
  const [pickerOpen, setPickerOpen] = useState(false)

  // Filter out lent and inactive accounts
  const eligibleAccounts = useMemo(() => {
    return accounts.filter(
      (a) =>
        a.kind !== 'lent' &&
        a.accountType !== 'lent' &&
        (a.status ? a.status === 'active' : a.isActive) &&
        !a.isHidden,
    )
  }, [accounts])

  const isCashAccount = (account: Account) =>
    account.kind === 'cash' || account.accountType === 'cash'

  const cardAccounts = useMemo(
    () => eligibleAccounts.filter((a) => a.kind === 'card'),
    [eligibleAccounts],
  )
  const cashAccount = useMemo(
    () => eligibleAccounts.find((a) => a.kind !== 'card' && isCashAccount(a)) ?? null,
    [eligibleAccounts],
  )
  const walletAccounts = useMemo(
    () => eligibleAccounts.filter((a) => a.kind !== 'card' && !isCashAccount(a)),
    [eligibleAccounts],
  )

  const selectedAccount = useMemo(() => {
    return eligibleAccounts.find((a) => a.id === selectedAccountId) ?? null
  }, [eligibleAccounts, selectedAccountId])

  // Overpayment check
  const isOverpaying = amount > debt.outstandingAmount
  const isInvalidAmount = isNaN(amount) || amount <= 0

  // Insufficient funds check
  const hasInsufficientFunds = selectedAccount ? selectedAccount.balance < amount : false

  const canSubmit =
    !isInvalidAmount &&
    !isOverpaying &&
    Boolean(selectedAccount) &&
    !hasInsufficientFunds &&
    !saving

  const presets = [
    { label: 'Full', fraction: 1 },
    { label: '50%', fraction: 0.5 },
    { label: '25%', fraction: 0.25 },
  ]
    .map(({ label, fraction }) => ({ label, value: Math.round(debt.outstandingAmount * fraction * 100) / 100 }))
    .filter(({ value }, index, options) => value > 0 && options.findIndex(option => option.value === value) === index)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit || !selectedAccount) return

    const paymentMethod: PaymentMethod =
      selectedAccount.kind === 'card'
        ? 'card'
        : isCashAccount(selectedAccount)
          ? 'cash'
          : 'ewallet'

    const success = await onSubmit({
      amount,
      card_id: selectedAccount.kind === 'card' ? selectedAccount.id : null,
      debt_id: debt.id,
      payment_date: paymentDate,
      payment_method: paymentMethod,
      wallet_id: selectedAccount.kind !== 'card' ? selectedAccount.id : null,
      note: note.trim() || null,
    })

    if (success) {
      onClose()
    }
  }

  return (
    <ModalFrame
      mobilePresentation="sheet"
      title={`Repay ${debt.providerName}`}
      onClose={onClose}
      closeLabel="Close repay debt dialog"
      closeDisabled={saving}
      overlayClassName={pickerOpen ? 'invisible' : undefined}
      panelClassName={`${debtModalPanel} debt-movement`}
      actions={
        <div className="debt-movement-actions">
          <AppButton
            variant="secondary"
            type="button"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </AppButton>
          <AppButton
            variant="primary"
            type="submit"
            form="pay-debt-form"
            disabled={!canSubmit}
          >
            {saving ? 'Processing…' : 'Confirm Repayment'}
          </AppButton>
        </div>
      }
    >
      <form id="pay-debt-form" onSubmit={handleSubmit} className="debt-movement-form">
        <div className="debt-comparison">
          <div>
            <span>Original Amount</span>
            <strong>{currencyFormatter.format(debt.originalAmount)}</strong>
          </div>
          <div>
            <span>Remaining Balance</span>
            <strong>{currencyFormatter.format(debt.outstandingAmount)}</strong>
          </div>
        </div>

        <div>
          <label htmlFor="pay-amount" className={fieldLabel}>
            Payment Amount (PHP)
          </label>
          <div className="relative mt-1">
            <span aria-hidden="true" className="debt-currency">
              ₱
            </span>
            <MoneyInput
              id="pay-amount"
              aria-invalid={isOverpaying || isInvalidAmount}
              aria-describedby={isOverpaying || isInvalidAmount ? 'pay-amount-error' : undefined}
              autoComplete="off"
              value={amountInput}
              onValueChange={setAmountInput}
              className={fieldInput(isOverpaying || isInvalidAmount, 'debt-amount')}
              required
            />
          </div>

          {(isOverpaying || isInvalidAmount) && (
            <p id="pay-amount-error" role="alert" className={`mt-1.5 ${fieldError}`}>
              {isOverpaying ? 'Payment amount exceeds remaining debt balance.' : 'Enter an amount greater than zero.'}
            </p>
          )}
          <div className="debt-presets" role="group" aria-label="Portion of remaining balance">
            {presets.map(({ label, value }) => (
              <button
                key={label}
                type="button"
                onClick={() => setAmountInput(String(value))}
                disabled={saving || value <= 0}
                aria-pressed={amount === value && value > 0}
              >
                {label}
                <span>{currencyFormatter.format(value)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className={fieldLabel}>Source Account</p>
          <PaymentSourcePicker
            transactionEntry
            error={hasInsufficientFunds && selectedAccount
              ? `Insufficient balance in this account. Available: ${currencyFormatter.format(selectedAccount.balance)}.`
              : undefined}
            allowCash
            allowLent={false}
            cardAccounts={cardAccounts}
            cardId={selectedAccount?.kind === 'card' ? selectedAccount.id : ''}
            cashAccount={cashAccount}
            errorId="pay-source-error"
            label="Source Account"
            lentAccounts={[]}
            method={
              !selectedAccount
                ? 'cash'
                : selectedAccount.kind === 'card'
                  ? 'card'
                  : isCashAccount(selectedAccount)
                    ? 'cash'
                    : 'ewallet'
            }
            onChange={(method, accountId) => {
              setSelectedAccountId(method === 'cash' ? (cashAccount?.id ?? '') : accountId)
            }}
            onOpenChange={setPickerOpen}
            requiredAmount={isInvalidAmount ? undefined : amount}
            sheetTitle="Pay from"
            unselected={!selectedAccount}
            walletAccounts={walletAccounts}
            walletId={
              selectedAccount && selectedAccount.kind !== 'card' && !isCashAccount(selectedAccount)
                ? selectedAccount.id
                : ''
            }
          />
          {eligibleAccounts.length === 0 && (
            <p className={fieldError}>No active source accounts found. Add a bank card, e-wallet or cash account first.</p>
          )}
        </div>

        <div>
          <label htmlFor="pay-date" className={fieldLabel}>
            Payment Date
          </label>
          <div className="mt-1">
            <input
              id="pay-date"
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className={fieldInput(false)}
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="pay-note" className={fieldLabel}>
            Note or Reference (Optional)
          </label>
          <div className="mt-1">
            <textarea
              id="pay-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Receipt or confirmation number"
              className={fieldTextarea(false, 'min-h-20')}
            />
          </div>
        </div>
      </form>
    </ModalFrame>
  )
}
