import type { ReactNode } from 'react'

import { formatLongDate } from '@/shared/lib/date'

export function DashboardHeader({ action }: { action?: ReactNode }) {
  return (
    <header className="dash-header">
      <h1>
        <img src="/pennywings-butterfly-transparent.png" alt="" width="32" height="32" />
        My PennyWings
      </h1>
      <div className="dash-header-side">
        <p>{formatLongDate(new Date())}</p>
        {action}
      </div>
    </header>
  )
}
