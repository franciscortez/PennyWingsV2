import { useEffect, useRef } from 'react'

import { alerts } from '@/lib/alert'

export function useErrorAlert(error: string | null, showError = alerts.error) {
  const lastShownError = useRef<string | null>(null)

  useEffect(() => {
    if (!error || !navigator.onLine) {
      lastShownError.current = null
      return
    }

    if (lastShownError.current === error) {
      return
    }

    lastShownError.current = error
    showError(error)
  }, [error, showError])
}
