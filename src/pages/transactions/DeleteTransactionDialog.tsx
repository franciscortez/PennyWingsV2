import { useRef, useState } from 'react'

import type { Transaction } from '@/features/transactions/model'
import {
  currency,
  getAmountStyle,
  getTransactionAccount,
  getTransactionLabel,
} from '@/features/transactions'
import { formatDate } from '@/shared/lib/date'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { ModalFrame } from '@/shared/ui/ModalFrame'
import './deletion.css'

type DeleteTransactionDialogProps = {
  transaction: Transaction
  onCancel: () => void
  onConfirm: (transaction: Transaction) => Promise<void>
}

export function DeleteTransactionDialog({ transaction, onCancel, onConfirm }: DeleteTransactionDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const submitted = useRef(false)
  const [deleting, setDeleting] = useState(false)
  const amount = getAmountStyle(transaction).prefix + currency.format(transaction.amount)

  const cancel = () => {
    if (!submitted.current) onCancel()
  }

  const confirm = () => {
    if (submitted.current) return
    submitted.current = true
    setDeleting(true)
    void onConfirm(transaction)
  }

  return (
    <ModalFrame
      title="Delete transaction?"
      description="The balance changes will be reversed."
      closeLabel="Close deletion confirmation"
      initialFocusRef={cancelRef}
      closeDisabled={deleting}
      onClose={cancel}
      panelClassName="txn-delete font-geist"
      actions={
        <div className="txn-delete-actions">
          <button type="button" className="txn-delete-confirm" aria-disabled={deleting} onClick={confirm}>
            <span aria-live="polite">{deleting ? 'Deleting…' : 'Delete'}</span>
          </button>
          <button type="button" ref={cancelRef} aria-disabled={deleting} onClick={cancel}>Cancel</button>
        </div>
      }
    >
      <div className="txn-delete-record">
        <p className="txn-delete-meta">
          <span className="capitalize">{transaction.type}</span>
          <time dateTime={transaction.transaction_date}>{formatDate(transaction.transaction_date)}</time>
        </p>
        <FormattedFigure className="txn-delete-amount" value={amount} />
        {transaction.fee_amount && transaction.fee_amount > 0 ? (
          <p>Fee <FormattedFigure value={currency.format(transaction.fee_amount)} /></p>
        ) : null}
        <p className="txn-delete-name" dir="auto">{getTransactionLabel(transaction)}</p>
        <p dir="auto">{getTransactionAccount(transaction)}</p>
      </div>
    </ModalFrame>
  )
}
