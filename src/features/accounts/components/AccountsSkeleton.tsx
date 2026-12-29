function Placeholder({ className }: { className: string }) {
  return <div className={`motion-safe:animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700 ${className}`} aria-hidden="true" />
}

export function AccountsSkeleton() {
  return (
    <div className="accounts-design font-geist" aria-busy="true" aria-label="Loading accounts">
      <h1>My Accounts</h1>
      <div className="account-overview">
        <Placeholder className="h-24" />
        <div className="account-categories">
          {[1, 2, 3, 4].map(item => <Placeholder key={item} className="h-12" />)}
        </div>
        <Placeholder className="h-12" />
      </div>
      <div className="account-tools">
        <Placeholder className="h-12" />
        <Placeholder className="h-12" />
      </div>
      <div className="account-grid">
        {[1, 2, 3].map(item => <Placeholder key={item} className="aspect-square" />)}
      </div>
    </div>
  )
}
