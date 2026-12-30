import './appearance.css'
import { Check } from 'lucide-react'
import { useId, useLayoutEffect, useRef, type KeyboardEvent, type RefObject } from 'react'

import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { appearanceDescription, appearanceOptions } from '@/shared/lib/appearance'
import { AppearanceIcon } from '@/shared/ui/AppearanceIcon'
import { ModalFrame } from '@/shared/ui/ModalFrame'
import { useTheme } from '@/shared/ui/ThemeProvider'

type AppearanceDialogProps = {
  open: boolean
  onClose: () => void
  returnFocusRef?: RefObject<HTMLElement | null>
}

export function AppearanceDialog({ open, onClose, returnFocusRef }: AppearanceDialogProps) {
  const { preference, setPreference } = useTheme()
  const systemTheme = useMediaQuery('(prefers-color-scheme: dark)') ? 'dark' : 'light'
  const titleId = useId()
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])
  const initialFocusRef = useRef<HTMLElement | null>(null)

  useLayoutEffect(() => {
    if (open) initialFocusRef.current?.scrollIntoView?.({ behavior: 'instant', block: 'nearest' })
  }, [open])

  if (!open) return null

  const focusAndSelect = (index: number) => {
    const next = appearanceOptions[index]
    if (!next) return
    setPreference(next.value)
    optionRefs.current[index]?.focus()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const total = appearanceOptions.length
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault()
      focusAndSelect((index + 1) % total)
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault()
      focusAndSelect((index - 1 + total) % total)
    } else if (event.key === 'Home') {
      event.preventDefault()
      focusAndSelect(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      focusAndSelect(total - 1)
    }
  }

  return (
    <ModalFrame
      mobilePresentation="sheet"
      title="Appearance"
      titleId={titleId}
      description="Choose how PennyWings looks on this device."
      closeLabel="Close appearance dialog"
      onClose={onClose}
      initialFocusRef={initialFocusRef}
      returnFocusRef={returnFocusRef}
      panelClassName="max-w-md font-geist"
      headerClassName="appearance-header"
    >
      <div role="radiogroup" aria-labelledby={titleId} className="appearance-dialog">
        {appearanceOptions.map((option, index) => {
          const checked = preference === option.value
          const optionLabelId = `${titleId}-${option.value}-label`
          const optionHintId = `${titleId}-${option.value}-hint`
          return (
            <button
              key={option.value}
              ref={(node) => {
                optionRefs.current[index] = node
                if (checked) initialFocusRef.current = node
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-labelledby={optionLabelId}
              aria-describedby={optionHintId}
              tabIndex={checked ? 0 : -1}
              className="appearance-option"
              onClick={() => setPreference(option.value)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              <span className="appearance-option-icon" aria-hidden="true">
                <AppearanceIcon preference={option.value} size={20} strokeWidth={1.85} />
              </span>
              <span className="appearance-option-copy">
                <span id={optionLabelId} className="appearance-option-label">{option.label}</span>
                <span id={optionHintId} className="appearance-option-hint">
                  {appearanceDescription(option.value, systemTheme)}
                </span>
              </span>
              <span className="appearance-option-indicator" aria-hidden="true">
                {checked ? <Check size={14} strokeWidth={3} /> : null}
              </span>
            </button>
          )
        })}
      </div>
    </ModalFrame>
  )
}
