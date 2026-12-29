import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, ShoppingBag, XCircle } from 'lucide-react'

import { AppButton } from '@/shared/ui/Button'
import { fieldInput } from '@/shared/ui/fieldStyles'
import { ModalFrame } from '@/shared/ui/ModalFrame'
import './debtMovement.css'
import { debtModalPanelWide } from '@/features/debts/lib/debtStyles'
import type { Debt, DebtActivityItem, DebtCharge, DebtPayment } from '@/features/debts/model/debts.types'

type DebtPaymentHistoryModalProps = {
  charges?: DebtCharge[]
  debt: Debt
  onClose: () => void
  onReverse: (paymentId: string, reason?: string) => Promise<boolean>
  onVoidCharge?: (chargeId: string, reason?: string) => Promise<boolean>
  payments: DebtPayment[]
  saving: boolean
  selectedPaymentId?: string
}

type PendingAction = { id: string; kind: 'reverse' | 'void' } | null

const currencyFormatter = new Intl.NumberFormat('en-PH', {
  currency: 'PHP',
  minimumFractionDigits: 2,
  style: 'currency',
})

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

export function DebtPaymentHistoryModal({
  charges = [],
  debt,
  onClose,
  onReverse,
  onVoidCharge,
  payments,
  saving,
  selectedPaymentId,
}: DebtPaymentHistoryModalProps) {
  const [pending, setPending] = useState<PendingAction>(null)
  const [reason, setReason] = useState<string>('')
  const cancelRef = useRef<HTMLButtonElement>(null)
  const activeRowRef = useRef<HTMLLIElement | null>(null)
  const selectedPaymentRef = useRef<HTMLLIElement>(null)

  useEffect(() => {
    selectedPaymentRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [selectedPaymentId])

  useEffect(() => {
    if (pending) {
      cancelRef.current?.focus()
    } else if (activeRowRef.current) {
      const row = activeRowRef.current
      const action = row.querySelector('button')
      if (action && !action.disabled) action.focus()
      else row.focus()
      activeRowRef.current = null
    }
  }, [pending])

  const activity = useMemo<DebtActivityItem[]>(() => {
    const items: DebtActivityItem[] = [
      ...charges
        .filter((c) => c.debtId === debt.id)
        .map((charge) => ({
          charge,
          createdAt: charge.createdAt,
          date: charge.chargeDate,
          kind: 'charge' as const,
        })),
      ...payments
        .filter((p) => p.debtId === debt.id)
        .map((payment) => ({
          createdAt: payment.createdAt,
          date: payment.paymentDate,
          kind: 'payment' as const,
          payment,
        })),
    ]
    return items.sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    )
  }, [charges, payments, debt.id])

  const activeChargeCount = charges.filter(
    (c) => c.debtId === debt.id && c.status === 'active',
  ).length
  const canVoid = Boolean(onVoidCharge) && debt.status !== 'archived' && activeChargeCount > 1

  const closePending = () => {
    setPending(null)
    setReason('')
  }

  const handleConfirm = async () => {
    if (!pending || saving) return
    const trimmed = reason.trim() || undefined
    const success =
      pending.kind === 'reverse'
        ? await onReverse(pending.id, trimmed)
        : await (onVoidCharge?.(pending.id, trimmed) ?? Promise.resolve(false))
    if (success) closePending()
  }

  return (
    <ModalFrame
      mobilePresentation="sheet"
      title={`Activity: ${debt.providerName}`}
      onClose={onClose}
      closeLabel="Close activity dialog"
      closeDisabled={saving}
      panelClassName={`${debtModalPanelWide} debt-movement`}
      actions={
        <div className="debt-movement-actions">
          <AppButton variant="secondary" type="button" onClick={onClose} disabled={saving}>
            Close
          </AppButton>
        </div>
      }
    >
      <div className="debt-comparison">
        <div>
          <span>Total Charged</span>
          <strong>{currencyFormatter.format(debt.originalAmount)}</strong>
        </div>
        <div>
          <span>Remaining Outstanding</span>
          <strong>{currencyFormatter.format(debt.outstandingAmount)}</strong>
        </div>
      </div>
      <h3 className="mt-5 text-base font-semibold">Activity ({activity.length})</h3>
      {activity.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          No purchases or repayments have been recorded for this debt yet.
        </p>
      ) : (
        <ul className="debt-activity">
          {activity.map(item => {
            const purchase = item.kind === 'charge'
            const entry = purchase ? item.charge : item.payment
            const inactive = purchase ? entry.status === 'voided' : entry.status === 'reversed'
            const action = purchase ? 'void' : 'reverse'
            const confirming = pending?.kind === action && pending.id === entry.id
            const selected = !purchase && entry.id === selectedPaymentId
            const amount = currencyFormatter.format(entry.amount)
            const source = !purchase ? item.payment.accountName ?? item.payment.paymentMethod : null
            const note = purchase ? item.charge.voidReason : item.payment.reversalReason
            const Icon = inactive ? XCircle : purchase ? ShoppingBag : CheckCircle2
            const status = purchase
              ? inactive ? 'Purchase voided' : 'Purchase'
              : inactive ? 'Reversed' : 'Repayment'
            const title = purchase ? 'Void this purchase?' : 'Reverse this repayment?'

            return (
              <li
                key={`${item.kind}-${entry.id}`}
                ref={selected ? selectedPaymentRef : undefined}
                tabIndex={-1}
                aria-current={selected || undefined}
              >
                <div className="debt-event">
                  <span className="debt-event-status">
                    <Icon size={17} aria-hidden="true" />
                    <span>{status}</span>
                  </span>
                  <strong className={inactive ? 'line-through' : undefined}>
                    {purchase ? '+' : '-'}{amount}
                  </strong>
                </div>
                <div className="debt-event-details">
                  <div>
                    <time dateTime={item.date}>{formatDate(item.date)}</time>
                    {source && <span> · {source}</span>}
                    {entry.note && <p dir="auto">{entry.note}</p>}
                    {inactive && note && <p>Reason: {note}</p>}
                  </div>
                  {!inactive && (!purchase || canVoid) && !confirming && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={event => {
                        activeRowRef.current = event.currentTarget.closest('li')
                        setPending({ id: entry.id, kind: action })
                        setReason('')
                      }}
                    >
                      {purchase ? 'Void' : 'Reverse'}
                    </button>
                  )}
                </div>
                {confirming && (
                  <div className="debt-confirm" role="group" aria-labelledby="debt-confirm-title">
                    <h4 id="debt-confirm-title" className="font-semibold">{title}</h4>
                    <p id="debt-confirm-body">
                      {purchase
                        ? `This removes ${amount} from what you owe. You cannot void a purchase that has already been repaid.`
                        : `This refunds ${amount} to ${item.payment.accountName ?? 'your account'} and increases your remaining debt by ${amount}.`}
                    </p>
                    <label htmlFor="debt-action-reason" className="block font-medium">Reason (optional)</label>
                    <input
                      id="debt-action-reason"
                      type="text"
                      autoComplete="off"
                      value={reason}
                      disabled={saving}
                      onChange={event => setReason(event.target.value)}
                      className={fieldInput(false, 'min-w-0 rounded-xl px-3')}
                    />
                    <div className="debt-movement-actions">
                      <button
                        ref={cancelRef}
                        type="button"
                        aria-describedby="debt-confirm-body"
                        onClick={closePending}
                        disabled={saving}
                      >
                        Cancel
                      </button>
                      <button type="button" onClick={handleConfirm} disabled={saving}>
                        {purchase
                          ? saving ? 'Voiding…' : 'Confirm Void'
                          : saving ? 'Reversing…' : 'Confirm Reversal'}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </ModalFrame>
  )
}
