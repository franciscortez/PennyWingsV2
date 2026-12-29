import { useState } from 'react'
import { AppButton } from './Button'
import { fieldHint, fieldInput, fieldLabel } from './fieldStyles'
import { MoneyInput } from './MoneyInput'
import './monitoringFields.css'

type Option = { value: string; label: string; balance?: string }

export function MonitoringChoices({ id, label, searchLabel, options, value, onChange }: {
  id: string
  label: string
  searchLabel: string
  options: Option[]
  value: string
  onChange: (value: string) => void
}) {
  const [filter, setFilter] = useState('')
  const [expanded, setExpanded] = useState(false)
  const searchable = options.length > 6
  const query = searchable ? filter.trim().toLowerCase() : ''
  const selected = options.find(option => option.value === value)
  const visible = query
    ? options.filter(option => option.label.toLowerCase().includes(query))
    : searchable && !expanded
      ? options.filter((option, index) => index < 5 || option === selected)
      : options

  return (
    <fieldset className="min-w-0">
      <legend className={`mb-2 ${fieldLabel}`}>{label}</legend>
      {searchable && (
        <input
          type="search"
          aria-label={searchLabel}
          placeholder={searchLabel}
          value={filter}
          onChange={event => setFilter(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') event.preventDefault()
            if (event.key === 'Escape' && filter) {
              event.preventDefault()
              setFilter('')
            }
          }}
          autoComplete="off"
          className={fieldInput(false, 'mb-2 min-w-0 rounded-xl')}
        />
      )}
      {query && selected && !visible.includes(selected) && (
        <p className={`mb-2 ${fieldHint}`}>Selected: {selected.label}</p>
      )}
      <div className="plan-options">
        {visible.map(option => (
          <label key={option.value}>
            <span>{option.label}</span>
            {option.balance !== undefined && <span className="plan-balance">{option.balance}</span>}
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
          </label>
        ))}
        {!visible.length && (
          <p role="status" className={fieldHint}>
            {query ? 'No matches. Try another name.' : 'No expense categories available.'}
          </p>
        )}
      </div>
      {searchable && !query && (
        <AppButton
          type="button"
          size="sm"
          variant="ghost"
          className="mt-1 min-h-11 w-full rounded-xl"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Show fewer' : `Show all ${options.length}`}
        </AppButton>
      )}
    </fieldset>
  )
}

export function PlanAmount({ id, label, value, onChange }: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={`mb-2 block ${fieldLabel}`}>{label}</label>
      <div className="relative">
        <span id={`${id}-currency`} className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${fieldHint}`}>PHP</span>
        <MoneyInput
          id={id}
          name={id}
          aria-describedby={`${id}-currency`}
          autoComplete="off"
          value={value}
          onValueChange={onChange}
          className={fieldInput(false, 'min-w-0 rounded-xl pl-14 pr-3 font-semibold tabular-nums')}
          placeholder="0.00"
        />
      </div>
    </div>
  )
}
