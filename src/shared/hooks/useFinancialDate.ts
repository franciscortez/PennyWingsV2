import { useSyncExternalStore } from 'react'

import { getFinancialClock } from '@/shared/lib/financialDate'

const listeners = new Set<() => void>()
let date: string | undefined
let timer: number

function refresh() {
  const clock = getFinancialClock()
  window.clearTimeout(timer)
  timer = window.setTimeout(refresh, clock.msUntilMidnight)

  if (date === clock.date) return
  date = clock.date
  listeners.forEach(listener => listener())
}

function resume() {
  if (document.visibilityState === 'visible') refresh()
}

function subscribe(listener: () => void) {
  if (!listeners.size) {
    refresh()
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('pageshow', resume)
    window.addEventListener('focus', resume)
  }
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
    if (listeners.size) return
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', resume)
    window.removeEventListener('pageshow', resume)
    window.removeEventListener('focus', resume)
    date = undefined
  }
}

const snapshot = () => date ?? getFinancialClock().date

export function useFinancialDate() {
  return useSyncExternalStore(subscribe, snapshot)
}
