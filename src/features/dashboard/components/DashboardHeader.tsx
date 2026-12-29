import { formatLongDate } from '@/shared/lib/date'

export function DashboardHeader() {
  return (
    <header className="dash-header">
      <h1>
        <img src="/pennywings-butterfly-transparent.png" alt="" width="32" height="32" />
        My PennyWings
      </h1>
      <p>{formatLongDate(new Date())}</p>
    </header>
  )
}
