import { useRef } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import type { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'

import { useMediaQuery } from '@/shared/hooks/useMediaQuery'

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
import { debtChargeFormSchema } from '@/features/debts/model/debts.schema'
import type { Debt, DebtChargeValues } from '@/features/debts/model/debts.types'

type AddChargeModalProps = {
  debt: Debt
  onClose: () => void
  onSubmit: (values: DebtChargeValues) => Promise<boolean>
  saving: boolean
}

type AddChargeFormValues = z.input<typeof debtChargeFormSchema>

const currencyFormatter = new Intl.NumberFormat('en-PH', {
  currency: 'PHP',
  minimumFractionDigits: 2,
  style: 'currency',
})

export function AddChargeModal({ debt, onClose, onSubmit, saving }: AddChargeModalProps) {
  const amountInputRef = useRef<HTMLInputElement>(null)
  const isDesktop = useMediaQuery('(min-width: 768px) and (hover: hover) and (pointer: fine)')
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<AddChargeFormValues, unknown, z.output<typeof debtChargeFormSchema>>({
    defaultValues: {
      amount: '',
      charge_date: toDateInputValue(),
      note: '',
    },
    resolver: zodResolver(debtChargeFormSchema),
  })

  const watchedAmount = useWatch({ control, name: 'amount' })
  const rawAmount = Number(watchedAmount)
  const previewAmount = Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : 0
  const balanceAfter = debt.outstandingAmount + previewAmount

  const handleFormSubmit = async (values: z.output<typeof debtChargeFormSchema>) => {
    const success = await onSubmit({
      amount: Number(values.amount),
      charge_date: values.charge_date,
      debt_id: debt.id,
      note: values.note || null,
    })
    if (success) {
      onClose()
    }
  }

  return (
    <ModalFrame
      native
      mobilePresentation="sheet"
      title={`Add Purchase: ${debt.providerName}`}
      description="This adds to your debt without changing your account balances."
      initialFocusRef={isDesktop ? amountInputRef : undefined}
      onClose={onClose}
      closeLabel="Close add purchase dialog"
      closeDisabled={saving}
      panelClassName={`${debtModalPanel} debt-movement`}
      actions={
        <div className="debt-movement-actions">
          <AppButton variant="secondary" type="button" onClick={onClose} disabled={saving}>
            Cancel
          </AppButton>
          <AppButton
            variant="primary"
            type="submit"
            form="add-charge-form"
            disabled={saving}
          >
            {saving ? 'Adding…' : 'Add Purchase'}
          </AppButton>
        </div>
      }
    >
      <form
        id="add-charge-form"
        onSubmit={handleSubmit(handleFormSubmit)}
        className="debt-movement-form"
      >
        <div>
          <label htmlFor="charge-amount" className={fieldLabel}>
            Purchase Amount (PHP)
          </label>
          <div className="relative mt-1">
            <span aria-hidden="true" className="debt-currency">
              ₱
            </span>
            <Controller
              control={control}
              name="amount"
              render={({ field: { onChange, ref, ...field } }) => (
                <MoneyInput
                  {...field}
                  ref={(node) => {
                    amountInputRef.current = node
                    ref(node)
                  }}
                  id="charge-amount"
                  autoComplete="off"
                  placeholder="0.00"
                  aria-invalid={Boolean(errors.amount)}
                  aria-describedby={
                    errors.amount
                      ? 'charge-amount-error charge-balance-preview'
                      : 'charge-balance-preview'
                  }
                  className={fieldInput(Boolean(errors.amount), 'debt-amount')}
                  onValueChange={onChange}
                />
              )}
            />
          </div>
          {errors.amount && (
            <p id="charge-amount-error" className={`mt-1.5 ${fieldError}`}>{errors.amount.message}</p>
          )}
        </div>

        <div
          id="charge-balance-preview"
          aria-live="polite"
          aria-atomic="true"
          className="debt-comparison"
        >
          <div>
            <span>Owed now</span>
            <strong>{currencyFormatter.format(debt.outstandingAmount)}</strong>
          </div>
          <div>
            <span>Owed after</span>
            <strong>{currencyFormatter.format(balanceAfter)}</strong>
          </div>
        </div>

        <div>
          <label htmlFor="charge-date" className={fieldLabel}>
            Purchase Date
          </label>
          <div className="mt-1">
            <input
              id="charge-date"
              type="date"
              autoComplete="off"
              aria-invalid={Boolean(errors.charge_date)}
              aria-describedby={errors.charge_date ? 'charge-date-error' : undefined}
              className={fieldInput(Boolean(errors.charge_date))}
              {...register('charge_date')}
            />
          </div>
          {errors.charge_date && (
            <p id="charge-date-error" className={`mt-1.5 ${fieldError}`}>{errors.charge_date.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="charge-note" className={fieldLabel}>
            Note (Optional)
          </label>
          <div className="mt-1">
            <textarea
              id="charge-note"
              rows={2}
              placeholder="e.g. Headphones, 3 installments"
              aria-invalid={Boolean(errors.note)}
              aria-describedby={errors.note ? 'charge-note-error' : undefined}
              className={fieldTextarea(Boolean(errors.note), 'min-h-20')}
              {...register('note')}
            />
          </div>
          {errors.note && <p id="charge-note-error" className={`mt-1.5 ${fieldError}`}>{errors.note.message}</p>}
        </div>
      </form>
    </ModalFrame>
  )
}
