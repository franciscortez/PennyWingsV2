export function MonitoringSkeleton() {
  return (
    <div className="monitoring-design" aria-busy="true" aria-label="Loading monitoring">
      <header className="plans-header"><h1>Budgets &amp; Goals</h1></header>
      <div className="plans-layout motion-safe:animate-pulse" aria-hidden="true">
        <div className="plans-summary plans-placeholder" />
        <div className="plans-content">
          <div className="plans-tabs" />
          <div className="plans-list">
            {[1, 2, 3].map(id => <div key={id} className="plans-placeholder" />)}
          </div>
        </div>
      </div>
    </div>
  )
}
