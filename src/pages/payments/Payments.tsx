import { useLayoutEffect, useRef } from 'react'
import { useLocation, useSearchParams } from 'react-router'

import Debts from '@/pages/debts/Debts'
import Recurring from '@/pages/recurring/Recurring'
import type { PaymentView } from '@/shared/config/payments'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { PaymentOverview } from './PaymentOverview'
import '@/styles/finance.css'
import './payments.css'

const views = [
  { label: 'All', value: 'all' },
  { label: 'Debts', value: 'debts' },
  { label: 'Recurring', value: 'recurring' },
] as const

export default function Payments() {
  const container = useRef<HTMLDivElement>(null)
  const opener = useRef<string | null>(null)
  const { search, state } = useLocation()
  const [params, setParams] = useSearchParams()
  const selected = params.get('view')
  const view = selected === 'debts' || selected === 'recurring' ? selected : 'all'

  useLayoutEffect(() => {
    const root = container.current
    if (view === 'all' && opener.current && root) {
      const link = Array.from(root.querySelectorAll('a')).find(item => item.search === opener.current)
      const target = link ?? root.querySelector<HTMLButtonElement>('[aria-checked="true"]')
      target?.focus({ preventScroll: true })
    }
    opener.current = state?.fromPaymentOverview ? search : null
  }, [view, search, state])

  const selectView = (next: PaymentView) => {
    if (view === next) return
    setParams(next === 'all' ? {} : { view: next }, { replace: true })
  }

  return (
    <div
      ref={container}
      className="payments-design"
      onFocus={event => {
        if (event.target.matches(':is(.payments-views button, .payment-summary a, .payment-row, .payment-error button):focus-visible')) {
          event.target.scrollIntoView?.({ block: 'nearest', behavior: 'instant' })
        }
      }}
    >
      <header className="payments-header">
        <h1>Payments</h1>
        <SegmentedControl className="payments-views" label="Payment view" options={views} value={view} onChange={selectView} />
      </header>
      {view === 'all' && <PaymentOverview />}
      {view === 'debts' && <Debts />}
      {view === 'recurring' && <Recurring />}
    </div>
  )
}
