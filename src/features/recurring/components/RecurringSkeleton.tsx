export function RecurringSkeleton() {
  return (
    <div className="recurring-loading motion-safe:animate-pulse" aria-busy="true" aria-label="Loading recurring payments">
      <div className="recurring-overview" />
      <div className="recurring-list-skeleton" />
    </div>
  )
}
