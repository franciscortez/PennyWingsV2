export function DebtsSkeleton() {
  return (
    <div className="debt-loading motion-safe:animate-pulse" aria-busy="true" aria-label="Loading debts">
      <div className="debt-overview" />
      <div className="debt-status" />
      <div className="debt-notice" />
    </div>
  )
}
