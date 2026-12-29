export function TransactionsSkeleton() {
  return (
    <div className="activity-design" aria-busy="true" aria-label="Loading transactions">
      <header className="activity-header">
        <h1>Transaction History</h1>
        <div className="hidden h-12 w-48 max-w-full rounded-xl bg-pink-100 md:block dark:bg-slate-800" aria-hidden="true" />
      </header>
      <div className="activity-tools motion-safe:animate-pulse" aria-hidden="true">
        <div className="h-12 min-w-0 flex-[1_1_16rem] rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="activity-filters h-[50px] @max-[21rem]/activity:h-[98px] @max-[16rem]/activity:h-[242px]" />
      </div>
      <section className="activity-ledger">
        <TransactionsLoadingRows />
      </section>
    </div>
  )
}

export function TransactionsLoadingRows() {
  return (
    <div className="divide-y divide-slate-200 motion-safe:animate-pulse dark:divide-slate-700" aria-hidden="true">
      {[1, 2, 3, 4, 5].map(item => (
        <div key={item} className="flex min-h-32 justify-between gap-4 p-4 @min-[53rem]/activity:min-h-20">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-700" />
          </div>
          <div className="h-5 w-24 max-w-[40%] rounded bg-slate-200 dark:bg-slate-700" />
        </div>
      ))}
    </div>
  )
}
