export function DebtsSkeleton() {
  return (
    <div className="space-y-6 motion-safe:animate-pulse" aria-busy="true" aria-label="Loading debts">
      <div className="overflow-hidden rounded-[1.75rem] border border-pink-100/90 bg-white/90 shadow-wing dark:border-slate-800/90 dark:bg-slate-900/90 dark:shadow-none">
        <div className="grid grid-cols-1 divide-y divide-slate-200/70 lg:grid-cols-[1.45fr_1fr] lg:divide-x lg:divide-y-0 dark:divide-slate-800/80">
          <div className="p-6 sm:p-7">
            <div className="h-3 w-28 rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="mt-4 h-10 w-48 rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="mt-2.5 h-3 w-36 rounded-full bg-slate-100 dark:bg-slate-800/70" />
            <div className="mt-6 h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800" />
          </div>
          <div className="grid grid-cols-1 divide-y divide-slate-200/70 bg-slate-50/60 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-1 lg:divide-x-0 lg:divide-y dark:divide-slate-800/80 dark:bg-slate-950/35">
            {[0, 1].map((key) => (
              <div key={key} className="p-5 sm:p-6">
                <div className="h-3 w-24 rounded-full bg-slate-200 dark:bg-slate-800" />
                <div className="mt-3 h-7 w-32 rounded-full bg-slate-200 dark:bg-slate-800" />
                <div className="mt-2 h-3 w-40 rounded-full bg-slate-100 dark:bg-slate-800/70" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="h-12 w-full rounded-full bg-slate-200/70 sm:w-80 dark:bg-slate-800/70" />
        <div className="flex gap-2">
          <div className="h-11 w-48 rounded-full bg-slate-200/70 dark:bg-slate-800/70" />
          <div className="h-11 w-32 rounded-full bg-slate-200/70 dark:bg-slate-800/70" />
        </div>
      </div>

      <div className="overflow-hidden rounded-[1.75rem] border border-pink-100/90 bg-white/90 divide-y divide-slate-200/70 dark:border-slate-800/90 dark:bg-slate-900/90 dark:divide-slate-800/80">
        <div className="mx-5 my-3.5 h-3 w-20 rounded-full bg-slate-200 dark:bg-slate-800" />
        {[0, 1, 2].map((key) => (
          <div key={key} className="grid grid-cols-[1fr_minmax(5rem,1fr)_2rem] items-center gap-3 px-5 py-4">
            <div className="space-y-2">
              <div className="h-4 w-32 max-w-full rounded-full bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-24 rounded-full bg-slate-100 dark:bg-slate-800/70" />
            </div>
            <div className="h-4 w-20 justify-self-end rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="h-8 w-8 justify-self-end rounded-full bg-slate-200 dark:bg-slate-800" />
          </div>
        ))}
      </div>
    </div>
  )
}
