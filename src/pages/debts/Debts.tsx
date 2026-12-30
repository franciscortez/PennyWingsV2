import '@/styles/finance.css'
import './debts.css'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { useAccountsQuery } from '@/features/accounts'
import { emptyAccountsData } from '@/features/accounts/model'
import { useAuth } from '@/features/auth'
import { OfflineDataState } from '@/shared/ui/OfflineDataState'
import { useUnavailableOfflineData } from '@/shared/hooks/useUnavailableOfflineData'
import { invalidateDebtCaches } from '@/workflows/financial-cache/invalidate-financial-caches'
import { useDebtsData } from '@/features/debts'
import { useErrorAlert } from '@/shared/hooks/useErrorAlert'
import { alerts } from '@/shared/lib/alert'
import { reportCurrency } from '@/shared/lib/currency'
import { formatDate } from '@/shared/lib/date'
import {
  AddChargeModal,
  AddDebtModal,
  DebtPaymentHistoryModal,
  DebtsHeader,
  DebtsListSection,
  DebtsSkeleton,
  DebtsSummarySection,
  EditDebtModal,
  PayDebtModal,
} from '@/features/debts'
import type {
  Debt,
  DebtChargeValues,
  DebtCreateValues,
  DebtPayMutationValues,
  DebtStatus,
  DebtType,
  DebtUpdateValues,
} from '@/features/debts/model'

export default function Debts() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const repaymentId = searchParams.get('repayment')
  const requestedDebtId = searchParams.get('pay')
  const fromNotifications = searchParams.get('from') === 'notifications'
  const tabParam = searchParams.get('tab')
  const activeTab: DebtStatus = tabParam === 'paid' || tabParam === 'archived' ? tabParam : 'outstanding'
  const typeParam = searchParams.get('type')
  const typeFilter: DebtType | 'all' =
    typeParam === 'bnpl' || typeParam === 'credit_card' || typeParam === 'personal_loan' || typeParam === 'other'
      ? typeParam
      : 'all'

  const updateListFilter = (key: 'tab' | 'type', value: string, defaultValue: string) => {
    const nextParams = new URLSearchParams(searchParams)
    if (value === defaultValue) {
      nextParams.delete(key)
    } else {
      nextParams.set(key, value)
    }
    setSearchParams(nextParams, { replace: true, preventScrollReset: true })
  }
  const {
    addCharge,
    addDebt,
    archiveDebt,
    charges,
    debts,
    dueSoonCount,
    editDebt,
    error,
    loading,
    hasLoadedData,
    linkedHistory,
    linkedHistoryPending,
    overdueCount,
    payDebt,
    payments,
    reload,
    removeDebt,
    reversePayment,
    saving,
    totalOutstanding,
    totalSettled,
    unarchiveDebt,
    voidCharge,
  } = useDebtsData(user?.id, invalidateDebtCaches, 'all', repaymentId)

  const { data: { accounts } = emptyAccountsData } = useAccountsQuery(user?.id)
  useErrorAlert(error)
  const unavailable = useUnavailableOfflineData(hasLoadedData)

  const [addModalOpen, setAddModalOpen] = useState(false)
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null)
  const [payingDebt, setPayingDebt] = useState<Debt | null>(null)
  const [historyDebtId, setHistoryDebtId] = useState<string | null>(null)
  const [reversingLinkedPayment, setReversingLinkedPayment] = useState<string | null>(null)
  const [chargingDebt, setChargingDebt] = useState<Debt | null>(null)

  const openLinkedHistory = !historyDebtId && linkedHistory && (
    linkedHistory.payment.status === 'completed' || reversingLinkedPayment === repaymentId
  ) ? linkedHistory : null
  const historyDebt = openLinkedHistory?.debt ?? debts.find((debt) => debt.id === historyDebtId)

  const requestedDebt = requestedDebtId
    ? debts.find(debt => debt.id === requestedDebtId && debt.status === 'outstanding' && debt.outstandingAmount > 0) ?? null
    : null
  const [submittedDebt, setSubmittedDebt] = useState<Debt | null>(null)
  const debtToPay = payingDebt ?? requestedDebt ?? submittedDebt

  const closePayment = () => {
    setPayingDebt(null)
    setSubmittedDebt(null)
    if (!requestedDebtId) return
    if (fromNotifications) {
      void navigate('/notifications', { replace: true })
      return
    }
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('pay')
    nextParams.delete('from')
    setSearchParams(nextParams, { replace: true })
  }

  const closeLinkedHistory = () => {
    if (!repaymentId) return
    setReversingLinkedPayment(null)
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('repayment')
    setSearchParams(nextParams, { replace: true })
  }

  const closeHistory = () => {
    setHistoryDebtId(null)
    closeLinkedHistory()
  }

  const handleAddDebt = async (values: DebtCreateValues) => {
    const { error: mutationError } = await addDebt(values)
    if (mutationError) {
      alerts.error(mutationError.message)
      return false
    }
    alerts.success('Debt record created successfully.')
    return true
  }

  const handleEditDebt = async (id: string, values: DebtUpdateValues) => {
    const { error: mutationError } = await editDebt(id, values)
    if (mutationError) {
      alerts.error(mutationError.message)
      return false
    }
    alerts.success('Debt details updated.')
    return true
  }

  const handleArchive = async (debt: Debt) => {
    const confirmed = await alerts.confirm({
      title: 'Archive debt?',
      text: `Move “${debt.providerName}” to the Archived tab?`,
      confirmButtonText: 'Archive debt',
    })

    if (confirmed) {
      const { error: mutationError } = await archiveDebt(debt.id)
      if (mutationError) {
        alerts.error(mutationError.message)
        return
      }
      alerts.success('Debt archived.')
    }
  }

  const handleUnarchive = async (debt: Debt) => {
    const { error: mutationError } = await unarchiveDebt(debt.id)
    if (mutationError) {
      alerts.error(mutationError.message)
      return
    }
    alerts.success('Debt restored to active list.')
  }

  const handleDelete = async (debt: Debt) => {
    const confirmed = await alerts.confirmDelete(
      'debt',
      `Remove “${debt.providerName}” from Debts? Total charged was ${reportCurrency.format(debt.originalAmount)}. Added ${formatDate(debt.createdAt)}. Its repayments will still appear in Activity.`,
      'Delete debt',
    )
    if (!confirmed) return false

    const { error: deleteError } = await removeDebt(debt.id)
    if (deleteError) {
      alerts.error(deleteError.message)
      return false
    }

    alerts.success('Debt deleted from Debts.')
    return true
  }

  const handlePay = async (values: DebtPayMutationValues) => {
    setSubmittedDebt(debtToPay)
    const { error: mutationError } = await payDebt(values)
    if (mutationError) {
      setSubmittedDebt(null)
      alerts.error(mutationError.message)
      return false
    }
    alerts.success('Repayment completed successfully.')
    return true
  }

  const handleAddCharge = async (values: DebtChargeValues) => {
    const { error: mutationError } = await addCharge(values)
    if (mutationError) {
      alerts.error(mutationError.message)
      return false
    }
    alerts.success('Purchase added to your balance.')
    return true
  }

  const handleVoidCharge = async (chargeId: string, reason?: string) => {
    const { error: mutationError } = await voidCharge(chargeId, reason)
    if (mutationError) {
      alerts.error(mutationError.message)
      return false
    }
    alerts.success('Purchase voided and balance updated.')
    return true
  }

  const handleReverse = async (paymentId: string, reason?: string) => {
    if (paymentId === repaymentId) setReversingLinkedPayment(paymentId)
    const { error: mutationError } = await reversePayment(paymentId, reason)
    if (mutationError) {
      if (paymentId === repaymentId) {
        setReversingLinkedPayment(null)
      }
      alerts.error(mutationError.message)
      return false
    }
    alerts.success('Repayment reversed and balance restored.')
    return true
  }

  if (unavailable) return <div className="wrap-anywhere"><OfflineDataState /></div>

  return (
    <>
      <div
        className="debts-design"
        onFocus={event => {
          if (event.target.matches(':focus-visible') && !event.target.closest('[role="menu"], dialog')) {
            event.target.scrollIntoView?.({ block: 'nearest', behavior: 'instant' })
          }
        }}
      >
        <DebtsHeader onAddDebt={() => setAddModalOpen(true)} />

        {repaymentId && !linkedHistoryPending && !openLinkedHistory && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm dark:border-slate-700">
            <p role="status">This repayment is unavailable.</p>
            <button type="button" className="min-h-11 px-2 underline" onClick={closeLinkedHistory}>Dismiss</button>
          </div>
        )}

        {requestedDebtId && hasLoadedData && !debtToPay && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm dark:border-slate-700">
            <p role="status">This debt no longer needs a payment.</p>
            <button type="button" className="min-h-11 px-2 underline" onClick={closePayment}>
              {fromNotifications ? 'Back to notifications' : 'Dismiss'}
            </button>
          </div>
        )}

        {loading ? (
          <DebtsSkeleton />
        ) : error && !hasLoadedData ? (
          <section role="alert" className="debt-notice">
            <h2>Debts are unavailable</h2>
            <p>Check your connection and try again.</p>
            <button type="button" className="debt-primary" onClick={() => void reload()}>Retry</button>
          </section>
        ) : (
          <>
            <DebtsSummarySection
              dueSoonCount={dueSoonCount}
              overdueCount={overdueCount}
              totalOutstanding={totalOutstanding}
              totalSettled={totalSettled}
            />

            <DebtsListSection
              activeTab={activeTab}
              charges={charges}
              debts={debts}
              onActiveTabChange={(tab) => updateListFilter('tab', tab, 'outstanding')}
              onAddDebt={() => setAddModalOpen(true)}
              onAddPurchase={(debt) => setChargingDebt(debt)}
              onArchive={handleArchive}
              onDelete={saving ? undefined : handleDelete}
              onEdit={(debt) => setEditingDebt(debt)}
              onHistory={(debt) => {
                closeLinkedHistory()
                setHistoryDebtId(debt.id)
              }}
              onPay={(debt) => setPayingDebt(debt)}
              onTypeFilterChange={(type) => updateListFilter('type', type, 'all')}
              onUnarchive={handleUnarchive}
              typeFilter={typeFilter}
            />
          </>
        )}

        {/* Modals */}
        {addModalOpen && (
          <AddDebtModal
            existingDebts={debts}
            onAddPurchaseInstead={(debt) => {
              setAddModalOpen(false)
              setChargingDebt(debt)
            }}
            onClose={() => setAddModalOpen(false)}
            onSubmit={handleAddDebt}
            saving={saving}
          />
        )}

        {chargingDebt && (
          <AddChargeModal
            debt={chargingDebt}
            onClose={() => setChargingDebt(null)}
            onSubmit={handleAddCharge}
            saving={saving}
          />
        )}

        {editingDebt && (
          <EditDebtModal
            debt={editingDebt}
            onClose={() => setEditingDebt(null)}
            onSubmit={handleEditDebt}
            saving={saving}
          />
        )}

        {debtToPay && (
          <PayDebtModal
            accounts={accounts}
            key={debtToPay.id}
            debt={debtToPay}
            onClose={closePayment}
            onSubmit={handlePay}
            saving={saving}
          />
        )}

        {historyDebt && (
          <DebtPaymentHistoryModal
            key={historyDebt.id}
            charges={openLinkedHistory?.charges ?? charges}
            debt={historyDebt}
            payments={openLinkedHistory?.payments ?? payments}
            selectedPaymentId={openLinkedHistory?.payment.id}
            onClose={closeHistory}
            onReverse={handleReverse}
            onVoidCharge={handleVoidCharge}
            saving={saving}
          />
        )}
      </div>
    </>
  )
}
