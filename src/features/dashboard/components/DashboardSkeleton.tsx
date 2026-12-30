import type { ReactNode } from 'react'

import { DashboardHeader } from './DashboardHeader'

export function DashboardSkeleton({ action }: { action?: ReactNode }) {
  return (
    <div className="dashboard-design" aria-busy="true" aria-label="Loading dashboard">
      <DashboardHeader action={action} />
      <div className="dash-layout motion-safe:animate-pulse" aria-hidden="true">
        <div className="dash-overview min-h-72" />
        <div className="dash-progress min-h-36" />
        <div className="dashboard-calendar min-h-[30rem]" />
        <div className="dash-summary min-h-32" />
      </div>
    </div>
  )
}
