import { useId, useRef, useState, type FormEvent } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'

import { PaymentSourcePicker } from '@/features/transactions'
import { useConnectionFeedback } from '@/shared/hooks/useConnectionFeedback'
import { formatDate } from '@/shared/lib/date'
import { AppError } from '@/shared/lib/errors'
import { AppButton, ModalFrame, fieldError, fieldHint, fieldInput, fieldLabel, fieldTextarea } from '@/shared/ui'
import { appModalPanel } from '@/shared/ui/appDesignStyles'
import { MoneyInput } from '@/shared/ui/MoneyInput'
import type { useRecurringOptions } from '@/features/recurring/hooks/useRecurringOptions'
import { monthlyPreview, recurringFormSchema, type RecurringDraft } from '@/features/recurring/model'
import './recurringSheet.css'

type FormFields = z.input<typeof recurringFormSchema>

type RecurringFormProps = {
  draftId: string
  today: string
  options: ReturnType<typeof useRecurringOptions>
  onClose: () => void
  onSave: (draft: RecurringDraft) => Promise<void>
}

export function RecurringForm({ draftId, today, options, onClose, onSave }: RecurringFormProps) {
  const formId = useId()
  const { accounts, categories, sources } = options
  const feedback = useConnectionFeedback()
  const lock = useRef(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [source, setSource] = useState<{ id: string, card: boolean } | null>(null)
  const selected = sources.find(account => account.id === source?.id && (account.kind === 'card') === source.card)
  const cash = sources.find(account => account.kind === 'cash') ?? null
  const unavailableSource = Boolean(source && (!selected || accounts.isError))
  const {
    control, handleSubmit, register, setError, formState: { errors },
  } = useForm<FormFields, unknown, z.output<typeof recurringFormSchema>>({
    resolver: zodResolver(recurringFormSchema),
    defaultValues: { name: '', amount: '', categoryId: '', startDate: today, reminderDays: '3', note: '' },
    mode: 'onTouched',
    shouldFocusError: false,
  })
  const dates = monthlyPreview(useWatch({ control, name: 'startDate' }))
  const canSave = !saving && !unavailableSource && Boolean(categories.data?.length)
    && feedback?.state !== 'offline' && !feedback?.uncertain && feedback?.state !== 'refreshing'

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (lock.current || !canSave) {
      event.preventDefault()
      return
    }
    void handleSubmit(async values => {
      if (lock.current || !canSave) return
      if (!categories.data?.some(category => category.id === values.categoryId)) {
        setError('categoryId', { message: 'Choose an available expense category.' }, { shouldFocus: true })
        return
      }
      lock.current = true
      setSaving(true)
      try {
        await onSave({
          ...values,
          id: draftId,
          cardId: selected?.kind === 'card' ? selected.id : null,
          walletId: selected && selected.kind !== 'card' ? selected.id : null,
        })
      } catch (error) {
        lock.current = false
        setSaving(false)
        setError('root', {
          message: error instanceof AppError ? error.message : 'Could not save the schedule. Please try again.',
        })
      }
    }, invalid => {
      const order: Array<keyof FormFields> = ['name', 'amount', 'categoryId', 'startDate', 'reminderDays', 'note']
      const first = order.find(key => Boolean(invalid[key]))
      if (first) document.getElementById(`${formId}-${first}`)?.focus()
    })(event)
  }

  function field(name: keyof FormFields, extra = '') {
    const error = errors[name]
    return {
      id: `${formId}-${name}`,
      'aria-invalid': Boolean(error),
      'aria-describedby': error ? `${formId}-${name}-error` : undefined,
      className: fieldInput(Boolean(error), `min-w-0 rounded-xl px-3 ${extra}`),
    }
  }

  function errorFor(name: keyof FormFields) {
    const message = errors[name]?.message
    return message && <p role="alert" id={`${formId}-${name}-error`} className={fieldError}>{message}</p>
  }

  return (
    <ModalFrame
      mobilePresentation="sheet"
      title="New schedule"
      closeLabel="Close new schedule"
      closeDisabled={saving}
      onClose={onClose}
      overlayClassName={pickerOpen ? 'invisible' : undefined}
      panelClassName={`${appModalPanel} recurring-sheet max-w-xl`}
      actions={(
        <>
          {errors.root && !feedback?.uncertain && <p className={`mb-2 ${fieldError}`} role="alert">{errors.root.message}</p>}
          <div className="recurring-actions">
            <AppButton type="button" variant="secondary" disabled={saving} onClick={onClose}>Cancel</AppButton>
            <AppButton type="submit" form={formId} disabled={!canSave}>
              {saving ? 'Saving…' : 'Save schedule'}
            </AppButton>
          </div>
        </>
      )}
    >
      <form id={formId} onSubmit={handleFormSubmit} noValidate method="post" aria-label="Monthly schedule">
        <fieldset className="recurring-fields" disabled={saving}>
          <div>
            <label className={fieldLabel} htmlFor={`${formId}-name`}>Name</label>
            <input {...field('name')} {...register('name')} required autoComplete="off" maxLength={160} placeholder="e.g. Internet plan" />
            {errorFor('name')}
          </div>
          <div>
            <label className={fieldLabel} htmlFor={`${formId}-amount`}>Amount (PHP)</label>
            <div className="relative">
              <span aria-hidden="true" className="recurring-peso">₱</span>
              <Controller control={control} name="amount" render={({ field: { onChange, ...props } }) => (
                <MoneyInput {...props} {...field('amount', 'pl-9 font-semibold tabular-nums')}
                  autoComplete="off" placeholder="0.00" required onValueChange={onChange} />
              )} />
            </div>
            {errorFor('amount')}
          </div>
          <div>
            <label className={fieldLabel} htmlFor={`${formId}-categoryId`}>Expense category</label>
            <select {...field('categoryId')} {...register('categoryId')} required disabled={!categories.data?.length}>
              <option value="">{categories.isPending ? 'Loading categories…' : 'Choose a category'}</option>
              {categories.data?.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            {errorFor('categoryId')}
            {categories.isError || categories.data?.length === 0 ? (
              <p role="alert" className={fieldError}>
                {categories.isError ? 'Could not load categories.' : 'No expense categories available.'}{' '}
                <button type="button" className="recurring-link" onClick={() => void categories.refetch()}>Retry</button>
              </p>
            ) : null}
          </div>
          <div>
            <label className={fieldLabel} htmlFor={`${formId}-startDate`}>First due date</label>
            <input {...field('startDate')} {...register('startDate')} type="date" required min="1900-01-01" max="9999-12-31" />
            {errorFor('startDate')}
          </div>
          <div className="recurring-preview recurring-wide" aria-live="polite" aria-atomic="true">
            <p className={fieldLabel}>Repeats monthly</p>
            {dates.length ? (
              <ol aria-label="Monthly preview">
                {dates.map(date => <li key={date}><time dateTime={date}>{formatDate(date)}</time></li>)}
              </ol>
            ) : <p className={fieldHint}>Enter a first due date to preview the schedule.</p>}
          </div>
          <div className="recurring-wide">
            <label className={fieldLabel} htmlFor={`${formId}-reminderDays`}>Reminder</label>
            <select {...field('reminderDays')} {...register('reminderDays')}>
              <option value="off">Off</option>
              <option value="0">On the due date</option>
              <option value="1">1 day before</option>
              <option value="2">2 days before</option>
              <option value="3">3 days before</option>
            </select>
          </div>
          <div className="recurring-wide">
            <div className="flex flex-wrap items-center justify-between gap-x-2">
              <p className={fieldLabel}>Payment source (optional)</p>
              {source && <button type="button" className="recurring-link" onClick={() => setSource(null)}>Remove source</button>}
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
                errorId={`${formId}-source-error`}
                onChange={(method, id) => setSource({ id: method === 'cash' ? cash?.id ?? '' : id, card: method === 'card' })}
                onOpenChange={setPickerOpen}
              />
            )}
            {unavailableSource && <p role="alert" id={`${formId}-source-error`} className={fieldError}>Choose another source or remove it.</p>}
            {accounts.isPending && <p role="status" className={fieldHint}>Loading accounts…</p>}
            {accounts.isError ? (
              <p role="alert" className={fieldError}>
                Could not load accounts. <button type="button" className="recurring-link" onClick={() => void accounts.refetch()}>Retry</button>
              </p>
            ) : accounts.isSuccess && !sources.length && <p className={fieldHint}>No eligible personal accounts.</p>}
          </div>
          <div className="recurring-wide">
            <label className={fieldLabel} htmlFor={`${formId}-note`}>Notes (optional)</label>
            <textarea {...register('note')} id={`${formId}-note`} className={fieldTextarea(Boolean(errors.note), 'min-h-20 rounded-xl px-3')}
              aria-invalid={Boolean(errors.note)} aria-describedby={errors.note ? `${formId}-note-error` : undefined}
              rows={2} maxLength={1000} />
            {errorFor('note')}
          </div>
          <p className={`recurring-wide ${fieldHint}`}>This schedule won’t record expenses or charge your account.</p>
        </fieldset>
      </form>
    </ModalFrame>
  )
}
