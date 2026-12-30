import { useMemo } from 'react'
import { CalendarCheck, CalendarSync, ChevronRight, Plus, Receipt } from 'lucide-react'
import { Link } from 'react-router'

import { useAuth } from '@/features/auth'
import { formatCentavos, upcomingDays } from '@/features/recurring/model'
import { paymentPath } from '@/shared/config/payments'
import { useFinancialDate } from '@/shared/hooks/useFinancialDate'
import { useUnavailableOfflineData } from '@/shared/hooks/useUnavailableOfflineData'
import { reportCurrency } from '@/shared/lib/currency'
import { formatDate } from '@/shared/lib/date'
import { getDueUrgency } from '@/shared/lib/financialDate'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { OfflineDataState } from '@/shared/ui/OfflineDataState'
import { paymentOverview } from '@/workflows/recurring-payments/paymentOverview'
import { usePaymentRecords } from '@/workflows/recurring-payments/usePaymentRecords'

type Payment = ReturnType<typeof paymentOverview>['payments'][number]

function NextPayment({ payment, today }: { payment: Payment, today: string }) {
  const { kind, id, name, detail, amount, dueDate, overdueCount } = payment
  const debt = kind === 'debt'
  const urgency = getDueUrgency(dueDate, today)
  const Icon = debt ? Receipt : CalendarSync
  const target = debt ? paymentPath('debts', { pay: id }) : paymentPath('recurring', { payment: id })

  return (
    <li>
      <Link className="payment-row" to={target} state={{ fromPaymentOverview: true }}>
        <span className="payment-icon"><Icon aria-hidden="true" size={20} /></span>
        <span className="payment-name">
          <span className="sr-only">{kind === 'expense' ? 'Record payment for ' : 'Record repayment for '}</span>
          <strong dir="auto">{name}</strong>
          <span>{detail}</span>
        </span>
        <span className="payment-date" data-urgency={urgency?.status}>
          {urgency?.status === 'overdue' && <strong>{overdueCount > 1 ? `${overdueCount} overdue dates` : 'Overdue'}</strong>}
          {urgency?.status === 'today' && <strong>Due today</strong>}
          {urgency?.status === 'upcoming' && <strong>{urgency.days === 1 ? 'Due tomorrow' : `Due in ${urgency.days} days`}</strong>}
          {dueDate ? <time dateTime={dueDate}>{formatDate(dueDate)}</time> : 'No due date'}
        </span>
        <span className="payment-amount">
          <strong><FormattedFigure value={reportCurrency.format(amount)} /></strong>
          <span>{debt ? 'Balance' : kind === 'repayment' ? 'Installment' : 'Recurring'}</span>
        </span>
        <ChevronRight className="payment-arrow" size={18} aria-hidden="true" />
      </Link>
    </li>
  )
}

export function PaymentOverview() {
  const { user } = useAuth()
  const { debts, schedules } = usePaymentRecords(user?.id ?? '')
  const today = useFinancialDate()
  const overview = useMemo(() => debts.data && schedules.data
    ? paymentOverview(debts.data, schedules.data, today)
    : null, [debts.data, schedules.data, today])
  const unavailable = useUnavailableOfflineData(Boolean(overview))
  const failed = debts.isError || schedules.isError
  const retry = () => {
    void debts.refetch()
    void schedules.refetch()
  }

  if (unavailable) return <OfflineDataState heading="h2" />
  if (!overview && !failed) {
    return <div className="payment-loading" role="status" aria-busy="true">Loading payments…</div>
  }

  return (
    <>
      {failed && (
        <div className="payment-error" role="alert">
          <p>{overview ? 'Could not refresh payments. Showing your last loaded records.' : 'Could not load payments. Check your connection and try again.'}</p>
          <button type="button" onClick={retry}>Retry</button>
        </div>
      )}
      {overview && (
        <>
          <section className="payment-summary" aria-label="Payment overview">
            <div>
              <h2>Outstanding debt</h2>
              <strong><FormattedFigure value={formatCentavos(overview.outstanding)} /></strong>
              <Link to={paymentPath('debts', { create: '1' })} state={{ fromPaymentOverview: true }}>
                <Plus aria-hidden="true" size={17} />Add debt
              </Link>
            </div>
            <div>
              <h2>Recurring · next {upcomingDays} days</h2>
              <strong><FormattedFigure value={formatCentavos(overview.upcoming.centavos)} /></strong>
              <Link to={paymentPath('recurring', { create: '1' })} state={{ fromPaymentOverview: true }}>
                <Plus aria-hidden="true" size={17} />New schedule
              </Link>
            </div>
          </section>
          <section className="payment-list" aria-label="Next payments">
            <h2>Next payments</h2>
            {overview.payments.length ? (
              <ul>
                {overview.payments.map(payment => (
                  <NextPayment key={`${payment.kind}-${payment.id}`} payment={payment} today={today} />
                ))}
              </ul>
            ) : (
              <div className="payment-empty">
                <CalendarCheck size={32} aria-hidden="true" />
                <h3>No payments due</h3>
                <p>Add a debt or schedule a bill, subscription or installment to track it here.</p>
              </div>
            )}
          </section>
        </>
      )}
    </>
  )
}
