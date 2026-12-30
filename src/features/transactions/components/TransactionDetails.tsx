import { Link } from 'react-router'

import type { Transaction } from '@/features/transactions/model/transactions.types'
import { paymentPath } from '@/shared/config/payments'
import { formatDate } from '@/shared/lib/date'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { ModalFrame } from '@/shared/ui/ModalFrame'
import { currency, getAmountStyle, getDestinationName, getPaymentLabel, getSourceName } from './transactionPresentation'

import './transaction-details.css'

type TransactionDetailsProps = {
  transaction: Transaction
  canManage: boolean
  deleting: boolean
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
}

function focusScrollableBody(body: HTMLDivElement | null) {
  if (!body || typeof ResizeObserver === 'undefined') return
  const update = () => {
    body.tabIndex = body.scrollHeight > body.clientHeight ? 0 : -1
  }
  const observer = new ResizeObserver(update)
  observer.observe(body)
  for (const child of body.children) observer.observe(child)
  update()
  return () => observer.disconnect()
}

export function TransactionDetails({
  transaction, canManage, deleting, onClose, onEdit, onDelete,
}: TransactionDetailsProps) {
  const { amountClass, prefix } = getAmountStyle(transaction)
  const transfer = transaction.type === 'transfer'
  const repayment = transaction.debt_payment_id

  return (
    <ModalFrame
      title="Transaction details"
      closeLabel="Close transaction details"
      mobilePresentation="sheet"
      bodyRef={focusScrollableBody}
      panelClassName="txn-details font-geist max-w-lg rounded-3xl"
      onClose={onClose}
      actions={
        !canManage ? <p className="txn-details-readonly">View only</p> : repayment ? (
          <Link className="txn-details-edit" to={paymentPath('debts', { repayment })}>
            Manage in Debts
          </Link>
        ) : (
          <div className="txn-details-actions">
            <button type="button" className="txn-details-edit" onClick={onEdit} disabled={deleting}>
              <span>Edit<span className="txn-details-object"> transaction</span></span>
            </button>
            <button
              type="button"
              className="txn-details-delete"
              disabled={deleting}
              onClick={event => {
                event.currentTarget.focus({ preventScroll: true })
                onDelete()
              }}
            >
              {deleting ? 'Deleting…' : <span>Delete<span className="txn-details-object"> transaction</span></span>}
            </button>
          </div>
        )
      }
    >
      <div className="txn-details-summary">
        <p className="capitalize">{transaction.type}</p>
        <FormattedFigure
          className={`txn-details-amount ${amountClass}`}
          value={`${prefix}${currency.format(transaction.amount)}`}
        />
        <time dateTime={transaction.transaction_date}>{formatDate(transaction.transaction_date)}</time>
      </div>
      <dl>
        {transaction.fee_amount != null && transaction.fee_amount > 0 && (
          <div><dt>Fee</dt><dd><FormattedFigure value={currency.format(transaction.fee_amount)} /></dd></div>
        )}
        <div><dt>Category</dt><dd dir="auto">{transaction.category?.name || 'Uncategorized'}</dd></div>
        <div><dt>{transfer ? 'From' : 'Account'}</dt><dd dir="auto">{getSourceName(transaction)}</dd></div>
        {transfer ? (
          <div><dt>To</dt><dd dir="auto">{getDestinationName(transaction)}</dd></div>
        ) : transaction.payment_method !== 'cash' && (
          <div><dt>Payment method</dt><dd>{getPaymentLabel(transaction)}</dd></div>
        )}
        {transaction.description && (
          <div className="txn-details-note"><dt>Note</dt><dd dir="auto">{transaction.description}</dd></div>
        )}
      </dl>
    </ModalFrame>
  )
}
