import { useEffect, useState } from 'react'
import { AppButton } from '@/shared/ui'
import { AssistantMark } from '@/features/assistant/components/AssistantMark'

type AssistantLauncherProps = {
  expanded: boolean
  onOpen: () => void
}

export function AssistantLauncher({
  expanded,
  onOpen,
}: AssistantLauncherProps) {
  const [showHint, setShowHint] = useState(false)

  useEffect(() => {
    if (!showHint) return
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowHint(false)
    }
    document.addEventListener('keydown', dismiss)
    return () => document.removeEventListener('keydown', dismiss)
  }, [showHint])

  return (
    <div
      onPointerEnter={event => { if (event.pointerType === 'mouse') setShowHint(true) }}
      onPointerLeave={event => { if (!event.currentTarget.matches(':focus-within')) setShowHint(false) }}
      onFocus={event => setShowHint(event.target.matches(':focus-visible'))}
      onBlur={() => setShowHint(false)}
      className="fixed bottom-[calc(16px+var(--mobile-safe-bottom))] right-[calc(16px+var(--mobile-safe-right))] z-30 hidden md:block">
      <div hidden={!showHint || expanded} className="absolute bottom-full right-0 w-max max-w-56 pb-3">
        <div
          id="assistant-launcher-tooltip"
          role="tooltip"
          className="rounded-lg border border-pink-100 bg-white px-3 py-2 text-left shadow-lg shadow-pink-100/60 dark:border-slate-700 dark:bg-slate-800 dark:shadow-none"
        >
          <span className="block text-xs font-black text-gray-800 dark:text-slate-100">
            Ask PennyWings AI
          </span>
          <span className="mt-0.5 block text-xs font-medium text-gray-600 dark:text-slate-400">
            Get answers from your financial snapshot
          </span>
        </div>
      </div>

      <AppButton
        type="button"
        onClick={() => {
          setShowHint(false)
          onOpen()
        }}
        size="icon"
        className="h-[56px] w-[56px] rounded-full border-4 border-white bg-pink-600 shadow-xl shadow-pink-200/70 transition-colors duration-150 hover:bg-pink-700 focus-visible:ring-4 focus-visible:ring-pink-300 motion-reduce:transform-none motion-reduce:transition-none dark:border-slate-900 dark:shadow-none"
        aria-label="Open PennyWings AI Assistant"
        aria-describedby="assistant-launcher-tooltip"
        aria-expanded={expanded}
      >
        <AssistantMark
          size="md"
          className="h-[36px] w-[46px] bg-transparent shadow-none [&>img]:size-full"
        />
      </AppButton>
    </div>
  )
}
