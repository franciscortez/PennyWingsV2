import { useEffect, useRef } from 'react'

import { useFinancialDate } from '@/shared/hooks/useFinancialDate'

type Refetch = (options: { cancelRefetch: boolean }) => Promise<unknown>

export function useResumeRefetch(refetch: Refetch, enabled: boolean) {
  const today = useFinancialDate()
  const previousDate = useRef(today)

  useEffect(() => {
    if (!enabled) return
    const resume = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void refetch({ cancelRefetch: false })
      }
    }
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('pageshow', resume)
    window.addEventListener('focus', resume)
    return () => {
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('pageshow', resume)
      window.removeEventListener('focus', resume)
    }
  }, [enabled, refetch])

  useEffect(() => {
    if (previousDate.current === today) return
    previousDate.current = today
    if (enabled && navigator.onLine) void refetch({ cancelRefetch: false })
  }, [enabled, refetch, today])
}
