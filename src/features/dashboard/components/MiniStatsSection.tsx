type MiniStatsSectionProps = {
  accountCount: number
  loading: boolean
  profileLabel: string
  transactionCount: number
}

const count = new Intl.NumberFormat('en-PH')

export function MiniStatsSection({ accountCount, loading, profileLabel, transactionCount }: MiniStatsSectionProps) {
  return (
    <section aria-label="Account summary" className="dash-summary">
      <article><h2>Profile</h2><p dir="auto">{profileLabel}</p></article>
      <article><h2>Connected Accounts</h2><p>{loading ? '...' : count.format(accountCount)}</p></article>
      <article><h2>Latest Entries</h2><p>{loading ? '...' : count.format(transactionCount)}</p></article>
    </section>
  )
}
