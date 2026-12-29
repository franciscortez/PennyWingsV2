export function ReportsSkeleton() {
  return (
    <div className="reports-design" aria-busy="true" aria-label="Loading reports">
      <header className="report-header">
        <h1>Reports</h1>
        <div className="report-placeholder" aria-hidden="true" />
      </header>
      <div className="report-layout motion-safe:animate-pulse" aria-hidden="true">
        <div className="report-column">
          <div className="report-panel report-summary h-44" />
          <div className="report-panel h-80" />
        </div>
        <div className="report-column">
          <div className="report-panel h-72" />
          <div className="report-panel h-64" />
        </div>
      </div>
    </div>
  )
}
