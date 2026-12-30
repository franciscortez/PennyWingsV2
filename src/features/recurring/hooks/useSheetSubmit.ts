import { useRef, useState } from 'react'

import { useConnectionFeedback } from '@/shared/hooks/useConnectionFeedback'
import { AppError } from '@/shared/lib/errors'

export function useSheetSubmit(fallback: string) {
  const feedback = useConnectionFeedback()
  const lock = useRef(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ready = !saving && feedback?.state !== 'offline' && !feedback?.uncertain && feedback?.state !== 'refreshing'

  const submit = async (action: () => Promise<unknown>) => {
    if (lock.current || !ready) return
    lock.current = true
    setSaving(true)
    setError(null)
    try {
      await action()
    } catch (caught) {
      setError(caught instanceof AppError ? caught.message : fallback)
    } finally {
      lock.current = false
      setSaving(false)
    }
  }

  return { error: feedback?.uncertain ? null : error, ready, saving, submit }
}
