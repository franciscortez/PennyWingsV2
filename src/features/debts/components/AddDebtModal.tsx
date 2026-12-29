import { Controller, useForm, useWatch } from 'react-hook-form'
import type { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'

import { AppButton } from '@/shared/ui/Button'
import { MoneyInput } from '@/shared/ui/MoneyInput'
import { fieldError, fieldHint, fieldInput, fieldLabel } from '@/shared/ui/fieldStyles'
import { DebtFormSheet } from './DebtFormSheet'
import { debtCreateFormSchema } from '@/features/debts/model/debts.schema'
import type { Debt, DebtCreateValues } from '@/features/debts/model/debts.types'

type AddDebtModalProps = {
  existingDebts?: Debt[]
  onAddPurchaseInstead?: (debt: Debt) => void
  onClose: () => void
  onSubmit: (values: DebtCreateValues) => Promise<boolean>
  saving: boolean
}

type AddDebtFormValues = z.input<typeof debtCreateFormSchema>

const providerSuggestions = [
  'Atome',
  'SPayLater',
  'Billease',
  'BDO Card',
  'BPI Card',
  'GCredit',
  'Maya Credit',
]

const currencyFormatter = new Intl.NumberFormat('en-PH', {
  currency: 'PHP',
  minimumFractionDigits: 2,
  style: 'currency',
})

export function AddDebtModal({
  existingDebts = [],
  onAddPurchaseInstead,
  onClose,
  onSubmit,
  saving,
}: AddDebtModalProps) {
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<AddDebtFormValues, unknown, z.output<typeof debtCreateFormSchema>>({
    defaultValues: {
      debt_type: 'bnpl',
      due_date: '',
      note: '',
      original_amount: '',
      provider_name: '',
    },
    resolver: zodResolver(debtCreateFormSchema),
  })

  const watchedProvider = useWatch({ control, name: 'provider_name' })
  const typedProvider = (watchedProvider ?? '').trim().toLowerCase()
  const matchingDebt =
    typedProvider && onAddPurchaseInstead
      ? existingDebts.find(
          (debt) =>
            debt.status !== 'archived' &&
            debt.providerName.trim().toLowerCase() === typedProvider,
        )
      : undefined

  const handleFormSubmit = async (values: z.output<typeof debtCreateFormSchema>) => {
    const success = await onSubmit({
      debt_type: values.debt_type,
      due_date: values.due_date || null,
      note: values.note || null,
      original_amount: Number(values.original_amount),
      provider_name: values.provider_name.trim(),
    })
    if (success) {
      onClose()
    }
  }

  return (
    <DebtFormSheet
      errors={errors}
      register={register}
      onClose={onClose}
      onSubmit={handleSubmit(handleFormSubmit)}
      saving={saving}
      suggestions={
        <>
          <div className="debt-form-suggestions" role="group" aria-label="Provider suggestions">
            {providerSuggestions.map(name => (
              <button
                key={name}
                type="button"
                onClick={() => setValue('provider_name', name, { shouldDirty: true, shouldValidate: true })}
                aria-label={`Use ${name} as provider`}
                aria-pressed={typedProvider === name.toLowerCase()}
              >
                {name}
              </button>
            ))}
          </div>
          {matchingDebt && onAddPurchaseInstead && (
            <div role="status" className="debt-form-match">
              <p>
                {matchingDebt.providerName} already has{' '}
                <strong className="tabular-nums">
                  {currencyFormatter.format(matchingDebt.outstandingAmount)}
                </strong>{' '}
                outstanding. Add this as a purchase instead?
              </p>
              <AppButton
                type="button"
                variant="secondary"
                onClick={() => onAddPurchaseInstead(matchingDebt)}
                className="min-w-0 rounded-xl px-3 whitespace-normal"
              >
                Add purchase
              </AppButton>
            </div>
          )}
        </>
      }
      amountField={
        <div>
          <label htmlFor="original-amount" className={fieldLabel}>Total Amount (PHP)</label>
          <div className="relative mt-2">
            <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-600 dark:text-slate-400">
              ₱
            </span>
            <Controller
              control={control}
              name="original_amount"
              render={({ field: { onChange, ...field } }) => (
                <MoneyInput
                  {...field}
                  id="original-amount"
                  autoComplete="off"
                  placeholder="0.00"
                  aria-invalid={Boolean(errors.original_amount)}
                  aria-describedby={errors.original_amount ? 'original-amount-error' : 'original-amount-hint'}
                  className={fieldInput(Boolean(errors.original_amount), 'pr-3 pl-9 font-semibold tabular-nums')}
                  onValueChange={onChange}
                />
              )}
            />
          </div>
          {errors.original_amount ? (
            <p id="original-amount-error" role="alert" className={`mt-1.5 ${fieldError}`}>
              {errors.original_amount.message}
            </p>
          ) : (
            <p id="original-amount-hint" className={`mt-1.5 ${fieldHint}`}>Enter the full balance or purchase price.</p>
          )}
        </div>
      }
    />
  )
}
