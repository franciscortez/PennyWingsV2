import { useRef, useState } from 'react'

import { appearanceLabel, appearanceTriggerLabel } from '@/shared/lib/appearance'
import { AppearanceDialog } from '@/shared/ui/AppearanceDialog'
import { AppearanceIcon } from '@/shared/ui/AppearanceIcon'
import { AppButton } from '@/shared/ui/Button'
import { SidebarTooltip } from '@/shared/ui/SidebarTooltip'
import { useTheme } from '@/shared/ui/ThemeProvider'

type ThemeToggleProps = {
  expanded: boolean
}

export function ThemeToggle({ expanded }: ThemeToggleProps) {
  const { preference } = useTheme()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const currentLabel = appearanceLabel(preference)
  const accessibleName = appearanceTriggerLabel(preference)

  return (
    <>
      <SidebarTooltip enabled={!expanded} label={accessibleName}>
        {(tooltipProps) => (
          <AppButton
            {...tooltipProps}
            type="button"
            onClick={(event) => {
              triggerRef.current = event.currentTarget
              event.currentTarget.focus({ preventScroll: true })
              setOpen(true)
            }}
            variant="ghost"
            aria-label={accessibleName}
            aria-haspopup="dialog"
            className={`w-full motion-reduce:transform-none motion-reduce:transition-none dark:hover:text-pink-300 ${expanded ? 'justify-start gap-3 px-4' : 'px-0'}`}
          >
            <AppearanceIcon preference={preference} className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {expanded && (
              <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-2">
                <span>Appearance</span>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{currentLabel}</span>
              </span>
            )}
          </AppButton>
        )}
      </SidebarTooltip>
      <AppearanceDialog
        open={open}
        onClose={() => setOpen(false)}
        returnFocusRef={triggerRef}
      />
    </>
  )
}
