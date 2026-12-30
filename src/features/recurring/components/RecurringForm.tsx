import { useId, useRef, useState, type FormEvent, type RefObject } from 'react'
import { CalendarDays } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'

import { useConnectionFeedback } from '@/shared/hooks/useConnectionFeedback'
import { reportCurrency } from '@/shared/lib/currency'
import { formatDate } from '@/shared/lib/date'
import { AppError } from '@/shared/lib/errors'
import { AppButton, ModalFrame, fieldError, fieldHint, fieldInput, fieldLabel, fieldTextarea } from '@/shared/ui'
import { appModalPanel } from '@/shared/ui/appDesignStyles'
import { MoneyInput } from '@/shared/ui/MoneyInput'
import { usePaymentSource } from '@/features/recurring/hooks/usePaymentSource'
import type { RecurringOptions } from '@/features/recurring/hooks/useRecurringOptions'
import {
  frequencies,
  planEnd,
  recurringFormSchema,
  sourceShortfall,
  type Frequency,
  type RecurringDraft,
  type RecurringOccurrence,
  type RecurringSchedule,
} from '@/features/recurring/model'
import { ScheduleCalendar } from './ScheduleCalendar'
import { SourceField } from './SourceField'
import './recurringSheet.css'

type FormFields = z.input<typeof recurringFormSchema>

type RecurringFormProps = {
  draftId: string
  today: string
  options: RecurringOptions
  edit?: { schedule: RecurringSchedule, occurrence: RecurringOccurrence }
  plannedDebtIds?: ReadonlySet<string>
  returnFocusRef?: RefObject<HTMLElement | null>
  onClose: () => void
  onSave: (draft: RecurringDraft) => Promise<void>
}

function initialFields(today: string, edit: RecurringFormProps['edit']): FormFields {
  if (!edit) {
    return {
      kind: 'expense', name: '', amount: '', categoryId: '', debtId: '', startDate: today, frequency: 'monthly',
      customCount: '2', customUnit: 'month', ends: 'never', endDate: '', installmentCount: '12', reminderDays: '3', note: '',
    }
  }
  const { occurrence, schedule } = edit
  const match = (Object.keys(frequencies) as Frequency[]).find(key => key !== 'custom'
    && frequencies[key].unit === schedule.intervalUnit && frequencies[key].count === schedule.intervalCount)
  return {
    kind: schedule.debtId ? 'debt' : 'expense',
    name: schedule.name,
    amount: String(schedule.amount),
    categoryId: schedule.categoryId ?? '',
    debtId: schedule.debtId ?? '',
    startDate: occurrence.scheduledDate,
    frequency: match ?? 'custom',
    customCount: String(schedule.intervalCount),
    customUnit: schedule.intervalUnit,
    ends: schedule.endDate ? 'date' : schedule.installmentCount ? 'count' : 'never',
    endDate: schedule.endDate ?? '',
    installmentCount: String(schedule.installmentCount ?? Math.max(12, occurrence.sequence)),
    reminderDays: schedule.reminderDays === null ? 'off' : String(schedule.reminderDays) as FormFields['reminderDays'],
    note: schedule.note ?? '',
  }
}

export function RecurringForm({
  draftId, edit, onClose, onSave, options, plannedDebtIds, returnFocusRef, today,
}: RecurringFormProps) {
  const formId = useId()
  const { categories, debts } = options
  const feedback = useConnectionFeedback()
  const lock = useRef(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [calendar, setCalendar] = useState<'startDate' | 'endDate' | null>(null)
  const [saving, setSaving] = useState(false)
  const source = usePaymentSource(options, edit?.schedule)
  const {
    control, getValues, handleSubmit, register, setError, setValue, formState: { errors },
  } = useForm<FormFields, unknown, z.output<typeof recurringFormSchema>>({
    resolver: zodResolver(recurringFormSchema),
    defaultValues: initialFields(today, edit),
    mode: 'onTouched',
    shouldFocusError: false,
  })
  const values = useWatch({ control })
  const isDebt = values.kind === 'debt'
  const firstSequence = edit?.occurrence.sequence ?? 1
  const frequency = frequencies[values.frequency ?? 'monthly']
  const terms = {
    startDate: values.startDate ?? '',
    intervalUnit: values.frequency === 'custom' ? values.customUnit ?? 'month' : frequency.unit,
    intervalCount: values.frequency === 'custom' ? Number(values.customCount) : frequency.count,
    endDate: values.ends === 'date' && values.endDate ? values.endDate : null,
    installmentCount: values.ends === 'count' && /^\d+$/.test(values.installmentCount ?? '') ? Number(values.installmentCount) : null,
  }

  const end = planEnd(terms, firstSequence)
  const availableDebts = debts.data?.filter(debt => !plannedDebtIds?.has(debt.id)) ?? []
  const debtBalance = edit?.schedule.debt?.outstandingAmount
    ?? availableDebts.find(debt => debt.id === values.debtId)?.outstandingAmount
  const amount = Number(values.amount)
  const shortfall = sourceShortfall(source.selected, Math.min(amount, debtBalance ?? amount))
  const planned = end && amount > 0 ? Math.round(amount * 100) * end.count / 100 : null
  const uncovered = planned !== null && debtBalance !== undefined ? Math.round((debtBalance - planned) * 100) / 100 : null
  const canSave = !saving && !source.unavailable && !(source.choice && !source.selected)
    && feedback?.state !== 'offline' && !feedback?.uncertain && feedback?.state !== 'refreshing'
    && (isDebt ? Boolean(edit || availableDebts.length) : Boolean(categories.data?.length))

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (lock.current || !canSave) {
      event.preventDefault()
      return
    }
    void handleSubmit(async draft => {
      if (lock.current || !canSave) return
      if (draft.categoryId && !categories.data?.some(category => category.id === draft.categoryId)) {
        setError('categoryId', { message: 'Choose an available expense category.' })
        document.getElementById(`${formId}-categoryId`)?.focus()
        return
      }
      lock.current = true
      setSaving(true)
      try {
        await onSave({ ...draft, id: draftId, ...source.ids })
      } catch (error) {
        lock.current = false
        setSaving(false)
        setError('root', {
          message: error instanceof AppError ? error.message : 'Could not save the schedule. Please try again.',
        })
      }
    }, invalid => {
      const order: Array<keyof FormFields> = [
        'debtId', 'name', 'amount', 'categoryId', 'startDate', 'frequency', 'customCount', 'ends', 'endDate',
        'installmentCount', 'reminderDays', 'note',
      ]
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

  function dateInput(name: 'startDate' | 'endDate', label: string) {
    const start = name === 'startDate'
    const min = start ? '1900-01-01' : values.startDate || '1900-01-01'
    const max = start ? '9999-10-31' : '9999-12-31'
    return (
      <>
        <div>
          <label className={fieldLabel} htmlFor={`${formId}-${name}`}>{label}</label>
          <div className="schedule-date">
            <input {...field(name)} {...register(name)} type="date" required min={min} max={max} />
            <button type="button" aria-label={start ? 'First payment calendar' : 'End date calendar'}
              id={`${formId}-${name}-toggle`} aria-expanded={calendar === name}
              onClick={() => setCalendar(calendar === name ? null : name)}>
              <CalendarDays size={19} aria-hidden="true" />
            </button>
          </div>
          {errorFor(name)}
        </div>
        {calendar === name && (
          <ScheduleCalendar key={name + values[name] + min} value={values[name] || ''} today={today}
            min={min} max={max}
            onPick={date => {
              setValue(name, date, { shouldDirty: true, shouldValidate: true })
              setCalendar(null)
              document.getElementById(`${formId}-${name}-toggle`)?.focus()
            }} />
        )}
      </>
    )
  }

  const title = edit ? 'Edit this and future payments' : 'New schedule'

  return (
    <ModalFrame
      mobilePresentation="sheet"
      title={title}
      description={edit ? 'Paid, skipped and individually changed payments stay as they are.' : undefined}
      closeLabel={`Close ${title.toLowerCase()}`}
      closeDisabled={saving}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      overlayClassName={pickerOpen ? 'invisible' : undefined}
      panelClassName={`${appModalPanel} recurring-sheet max-w-xl`}
      actions={(
        <>
          {errors.root && !feedback?.uncertain && <p className={`mb-2 ${fieldError}`} role="alert">{errors.root.message}</p>}
          <div className="recurring-actions">
            <AppButton type="button" variant="secondary" disabled={saving} onClick={onClose}>Cancel</AppButton>
            <AppButton type="submit" form={formId} disabled={!canSave}>
              {saving ? 'Saving…' : edit ? 'Save changes' : 'Save schedule'}
            </AppButton>
          </div>
        </>
      )}
    >
      <form id={formId} onSubmit={handleFormSubmit} noValidate method="post" aria-label="Payment schedule">
        <fieldset className="recurring-fields schedule-fields" disabled={saving}>
          {!edit && (
            <fieldset className="recurring-wide recurring-kind">
              <legend className={fieldLabel}>What are you planning?</legend>
              <label><input type="radio" value="expense" {...register('kind')} /><span>Bill or subscription</span></label>
              <label><input type="radio" value="debt" {...register('kind')} /><span>Debt repayment</span></label>
            </fieldset>
          )}
          {isDebt && !edit && (
            <div className="recurring-wide">
              <label className={fieldLabel} htmlFor={`${formId}-debtId`}>Debt</label>
              <select {...field('debtId')} disabled={!availableDebts.length} {...register('debtId', {
                onChange: event => {
                  const debt = availableDebts.find(item => item.id === event.target.value)
                  if (debt && !getValues('name')) setValue('name', debt.providerName, { shouldValidate: true })
                },
              })}>
                <option value="">{debts.isPending ? 'Loading debts…' : 'Choose a debt'}</option>
                {availableDebts.map(debt => (
                  <option key={debt.id} value={debt.id}>{debt.providerName} ({reportCurrency.format(debt.outstandingAmount)} left)</option>
                ))}
              </select>
              {errorFor('debtId')}
              {debts.isError ? (
                <p role="alert" className={fieldError}>
                  Could not load debts. <button type="button" className="recurring-link" onClick={() => void debts.refetch()}>Retry</button>
                </p>
              ) : debts.isSuccess && !availableDebts.length
                ? <p className={fieldHint}>No unpaid debts without a payment plan. Add the debt in Debts first.</p>
                : <p className={fieldHint}>This plan’s reminders replace the debt’s own due date reminder.</p>}
            </div>
          )}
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
          {!isDebt && (
            <div>
              <label className={fieldLabel} htmlFor={`${formId}-categoryId`}>Expense category</label>
              <select key={categories.data?.length ?? 0} {...field('categoryId')} {...register('categoryId')} required disabled={!categories.data?.length}>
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
          )}
          {dateInput('startDate', edit ? 'Due date of this payment' : 'First due date')}
          <div>
            <label className={fieldLabel} htmlFor={`${formId}-frequency`}>Repeats</label>
            <select {...field('frequency')} {...register('frequency')}>
              {Object.entries(frequencies).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>
          {values.frequency === 'custom' && (
            <>
              <div>
                <label className={fieldLabel} htmlFor={`${formId}-customCount`}>Repeat every</label>
                <input {...field('customCount')} {...register('customCount')} inputMode="numeric" maxLength={2} autoComplete="off" />
                {errorFor('customCount')}
              </div>
              <div>
                <label className={fieldLabel} htmlFor={`${formId}-customUnit`}>Period</label>
                <select {...field('customUnit')} {...register('customUnit')}>
                  <option value="week">Weeks</option>
                  <option value="month">Months</option>
                  <option value="year">Years</option>
                </select>
              </div>
            </>
          )}
          <div>
            <label className={fieldLabel} htmlFor={`${formId}-ends`}>Ends</label>
            <select {...field('ends')} {...register('ends')}>
              <option value="never">{isDebt ? 'When the debt is settled' : 'Never'}</option>
              <option value="date">On a date</option>
              <option value="count">After a number of payments</option>
            </select>
          </div>
          {values.ends === 'date' && dateInput('endDate', 'End date')}
          {values.ends === 'count' && (
            <div>
              <label className={fieldLabel} htmlFor={`${formId}-installmentCount`}>Total payments</label>
              <input {...field('installmentCount')} {...register('installmentCount')} inputMode="numeric" maxLength={4} autoComplete="off" />
              {errorFor('installmentCount')}
              {firstSequence > 1 && <p className={fieldHint}>Counts every payment from the start. This one is #{firstSequence}.</p>}
            </div>
          )}
          {end && (
            <div className="recurring-wide" aria-live="polite">
              <p className={fieldHint}>
                {end.count === 1 ? '1 payment' : `${end.count.toLocaleString('en-PH')} payments`}, ending {formatDate(end.date)}
                {planned !== null && <> · {reportCurrency.format(planned)} in total</>}
              </p>
              {uncovered !== null && uncovered > 0 && (
                <p className={fieldHint}>{reportCurrency.format(uncovered)} of the debt will be left after this plan.</p>
              )}
            </div>
          )}
          <div>
            <label className={fieldLabel} htmlFor={`${formId}-reminderDays`}>Reminder</label>
            <select {...field('reminderDays')} {...register('reminderDays')}>
              <option value="off">Off</option>
              <option value="0">On the due date</option>
              <option value="1">1 day before</option>
              <option value="2">2 days before</option>
              <option value="3">3 days before</option>
            </select>
          </div>
          <div>
            <label className={fieldLabel} htmlFor={`${formId}-note`}>Notes (optional)</label>
            <textarea {...register('note')} id={`${formId}-note`} className={fieldTextarea(Boolean(errors.note), 'block h-12 min-h-12 rounded-xl px-3')}
              aria-invalid={Boolean(errors.note)} aria-describedby={errors.note ? `${formId}-note-error` : undefined}
              rows={1} maxLength={1000} />
            {errorFor('note')}
          </div>
          <SourceField optional options={options} source={source} onOpenChange={setPickerOpen} />
          {shortfall && <p className="recurring-wide schedule-shortfall" role="status">{shortfall}</p>}
          <p className={`recurring-wide ${fieldHint}`}>Nothing is charged automatically. Your balance changes only when you record a payment.</p>
        </fieldset>
      </form>
    </ModalFrame>
  )
}
