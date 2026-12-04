import { useState } from 'react'
import { useSearchParams } from 'react-router'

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
  DebtUpdateValues,
} from '@/features/debts/model'

export default function Debts() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const repaymentId = searchParams.get('repayment')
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
    const success = await addDebt(values)
    if (success) {
      alerts.success('Debt record created successfully.')
    }
    return success
  }

  const handleEditDebt = async (id: string, values: DebtUpdateValues) => {
    const success = await editDebt(id, values)
    if (success) {
      alerts.success('Debt details updated.')
    }
    return success
  }

  const handleArchive = async (debt: Debt) => {
    const confirmed = await alerts.confirm({
      title: 'Archive debt?',
      text: `Are you sure you want to archive "${debt.providerName}"? It will be moved to the Archived tab.`,
      confirmButtonText: 'Yes, Archive',
    })

    if (confirmed) {
      const success = await archiveDebt(debt.id)
      if (success) {
        alerts.success('Debt archived.')
      }
    }
  }

  const handleUnarchive = async (debt: Debt) => {
    const success = await unarchiveDebt(debt.id)
    if (success) {
      alerts.success('Debt restored to active list.')
    }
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
    const success = await payDebt(values)
    if (success) {
      alerts.success('Repayment completed successfully.')
    }
    return success
  }

  const handleAddCharge = async (values: DebtChargeValues) => {
    const success = await addCharge(values)
    if (success) {
      alerts.success('Purchase added to your balance.')
    }
    return success
  }

  const handleVoidCharge = async (chargeId: string, reason?: string) => {
    const success = await voidCharge(chargeId, reason)
    if (success) {
      alerts.success('Purchase voided and balance updated.')
    }
    return success
  }

  const handleReverse = async (paymentId: string, reason?: string) => {
    if (paymentId === repaymentId) setReversingLinkedPayment(paymentId)
    const success = await reversePayment(paymentId, reason)
    if (success) {
      alerts.success('Repayment reversed and balance restored.')
    } else if (paymentId === repaymentId) {
      setReversingLinkedPayment(null)
    }
    return success
  }

  if (unavailable) return <OfflineDataState />

  return (
    <>
      <div className="space-y-8">
        <DebtsHeader onAddDebt={() => setAddModalOpen(true)} />

        {repaymentId && !linkedHistoryPending && !openLinkedHistory && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm dark:border-slate-700">
            <p role="status">This repayment is unavailable.</p>
            <button type="button" className="min-h-11 px-2 underline" onClick={closeLinkedHistory}>Dismiss</button>
          </div>
        )}

        {loading ? (
          <DebtsSkeleton />
        ) : (
          <>
            <DebtsSummarySection
              dueSoonCount={dueSoonCount}
              overdueCount={overdueCount}
              totalOutstanding={totalOutstanding}
              totalSettled={totalSettled}
            />

            <DebtsListSection
              charges={charges}
              debts={debts}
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
              onUnarchive={handleUnarchive}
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

        {payingDebt && (
          <PayDebtModal
            accounts={accounts}
            debt={payingDebt}
            onClose={() => setPayingDebt(null)}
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
