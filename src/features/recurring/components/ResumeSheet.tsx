import { useId, useState, type FormEvent, type RefObject } from 'react'

import { AppButton, ModalFrame, fieldError, fieldHint, fieldInput, fieldLabel } from '@/shared/ui'
import { appModalPanel } from '@/shared/ui/appDesignStyles'
import { useSheetSubmit } from '@/features/recurring/hooks/useSheetSubmit'
import type { RecurringSchedule } from '@/features/recurring/model'
import './recurringSheet.css'

type ResumeSheetProps = {
  schedule: RecurringSchedule
  today: string
  returnFocusRef?: RefObject<HTMLElement | null>
  onClose: () => void
  onSave: (version: number, restartDate: string | null) => Promise<void>
}

export function ResumeSheet({ onClose, onSave, returnFocusRef, schedule, today }: ResumeSheetProps) {
  const id = useId()
  const [version] = useState(schedule.version)
  const [restart, setRestart] = useState(false)
  const [date, setDate] = useState(today)
  const { error, ready, saving, submit } = useSheetSubmit('Could not resume the schedule. Try again.')
  const dateError = restart && !(date >= today && date <= '9999-10-31') ? 'Choose today or a later date.' : null

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (dateError) {
      document.getElementById(`${id}-date`)?.focus()
      return
    }
    void submit(() => onSave(version, restart ? date : null))
  }

  return (
    <ModalFrame
      mobilePresentation="sheet"
      title="Resume schedule"
      description="Payments that fell during the pause won’t become overdue."
      closeLabel="Close resume schedule"
      closeDisabled={saving}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      panelClassName={`${appModalPanel} recurring-sheet max-w-xl`}
      actions={(
        <>
          {error && <p className={`mb-2 ${fieldError}`} role="alert">{error}</p>}
          <div className="recurring-actions">
            <AppButton type="button" variant="secondary" disabled={saving} onClick={onClose}>Cancel</AppButton>
            <AppButton type="submit" form={id} disabled={!ready}>{saving ? 'Resuming…' : 'Resume schedule'}</AppButton>
          </div>
        </>
      )}
    >
      <form id={id} noValidate method="post" onSubmit={handleSubmit} aria-label="Resume schedule">
        <fieldset className="recurring-fields" disabled={saving}>
          <fieldset className="recurring-wide recurring-kind">
            <legend className={fieldLabel}>When should payments start again?</legend>
            <label><input type="radio" name={`${id}-mode`} checked={!restart} onChange={() => setRestart(false)} /><span>On the next regular due date</span></label>
            <label><input type="radio" name={`${id}-mode`} checked={restart} onChange={() => setRestart(true)} /><span>On a new date</span></label>
          </fieldset>
          {restart && (
            <div className="recurring-wide">
              <label className={fieldLabel} htmlFor={`${id}-date`}>New due date</label>
              <input id={`${id}-date`} type="date" value={date} min={today} max="9999-10-31" required
                onChange={event => setDate(event.target.value)} aria-invalid={Boolean(dateError)}
                aria-describedby={dateError ? `${id}-date-error` : undefined}
                className={fieldInput(Boolean(dateError), 'min-w-0 rounded-xl px-3')} />
              {dateError ? <p role="alert" id={`${id}-date-error`} className={fieldError}>{dateError}</p>
                : <p className={fieldHint}>Later payments repeat from this date.</p>}
            </div>
          )}
        </fieldset>
      </form>
    </ModalFrame>
  )
}
