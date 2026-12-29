import { Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'

import '@/styles/finance.css'
import './activity.css'
import { DeleteTransactionDialog } from './DeleteTransactionDialog'
import { AppButton } from '@/shared/ui'
import { useAuth } from '@/features/auth'
import { OfflineDataState } from '@/shared/ui/OfflineDataState'
import { useUnavailableOfflineData } from '@/shared/hooks/useUnavailableOfflineData'
import { useErrorAlert } from '@/shared/hooks/useErrorAlert'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { useRecentCategoryIds } from '@/features/transactions'
import { useTransactionsData } from '@/workflows/record-transaction/useTransactionsData'
import { alerts } from '@/shared/lib/alert'
import {
  TransactionForm,
  TransactionsSkeleton,
  TransactionsTable,
} from '@/features/transactions'
import type { Transaction, TransactionFilterType, TransactionFormValues } from '@/features/transactions/model'

const pageSize = 10

const getPageFromUrl = (value: string | null) =>
  Math.max(1, Number.parseInt(value ?? '1', 10) || 1)

const getTypeFromUrl = (value: string | null): TransactionFilterType =>
  value === 'income' ||
  value === 'expense' ||
  value === 'withdrawal' ||
  value === 'transfer'
    ? value
    : 'all'

export default function Transactions() {
  const { user } = useAuth()
  const getRecentCategoryIds = useRecentCategoryIds(user?.id)
  const [searchParams, setSearchParams] = useSearchParams()
  const page = getPageFromUrl(searchParams.get('page'))
  const filterType = getTypeFromUrl(searchParams.get('type'))
  const searchQuery = searchParams.get('search') ?? ''
  const [formOpen, setFormOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null)
  // Phones create through the shell's quick add button, so the header action
  // only renders where that button does not (the same 768px breakpoint).
  const isPhone = useMediaQuery('(max-width: 767px)')
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(
    null,
  )

  const {
    cardAccounts,
    cashAccount,
    categories,
    createTransaction,
    deletingId,
    error,
    lentAccounts,
    loading,
    hasLoadedData,
    ledgerUnavailable,
    optionsLoading,
    retryOptions,
    reload,
    removeTransaction,
    saving,
    totalCount,
    totalPages,
    transactions,
    updateTransaction,
    walletAccounts,
  } = useTransactionsData({
    page,
    pageSize,
    search: searchQuery,
    type: filterType,
    userId: user?.id,
  })
  useErrorAlert(error)
  const unavailable = useUnavailableOfflineData(hasLoadedData)

  const openCreateForm = useCallback(() => {
    setEditingTransaction(null)
    setFormOpen(true)
  }, [])

  const setPage = useCallback((nextPage: number, replace = false) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set('page', String(nextPage))
        return next
      },
      { replace },
    )
  }, [setSearchParams])

  useEffect(() => {
    if (!hasLoadedData) return
    if (!loading && totalPages > 0 && page > totalPages) {
      setPage(totalPages, true)
    }

    if (!loading && totalPages === 0 && page > 1) {
      setPage(1, true)
    }
  }, [hasLoadedData, loading, page, setPage, totalPages])

  if (unavailable) return <OfflineDataState />
  if (loading) return <TransactionsSkeleton />

  const updateFilters = (value: string, type?: TransactionFilterType) => {
    if (!type && value === searchQuery) return
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (type) next.set('type', type)
        if (value) next.set('search', value)
        else next.delete('search')
        next.set('page', '1')
        return next
      },
      { replace: !type },
    )
  }

  const openEditForm = (transaction: Transaction) => {
    setEditingTransaction(transaction)
    setFormOpen(true)
  }

  const closeForm = () => {
    if (!saving) {
      setEditingTransaction(null)
      setFormOpen(false)
    }
  }

  const handleFormSubmit = async (values: TransactionFormValues) => {
    const action = editingTransaction ? 'updated' : 'created'

    const { error: saveError } = editingTransaction
      ? await updateTransaction(editingTransaction, values)
      : await createTransaction(values)

    if (saveError) {
      alerts.error(saveError.message)
      return false
    }

    alerts.success(`Transaction ${action}.`)
    return true
  }

  const handleDelete = async (transaction: Transaction) => {
    const { error: deleteError } = await removeTransaction(transaction)
    setPendingDelete(null)

    if (deleteError) {
      alerts.error(deleteError.message)
    } else {
      alerts.success('Transaction deleted.')
    }
  }

  return (
    <>
      <div className="activity-design">
        <header className="activity-header">
          <h1>Transaction History</h1>
          {!isPhone && (
            <AppButton type="button" onClick={openCreateForm}>
              <Plus className="size-5 shrink-0" aria-hidden="true" />
              <span>New Transaction</span>
            </AppButton>
          )}
        </header>
        {ledgerUnavailable ? (
          <section className="activity-empty" role="alert">
            <p>Couldn’t load your transactions.</p>
            <AppButton type="button" variant="secondary" onClick={() => void reload()}>Try again</AppButton>
          </section>
        ) : (
          <TransactionsTable
            currentUserId={user?.id}
            deletingId={deletingId}
            filterType={filterType}
            loading={loading}
            page={page}
            pageSize={pageSize}
            searchQuery={searchQuery}
            totalCount={totalCount}
            totalPages={totalPages}
            transactions={transactions}
            onDelete={setPendingDelete}
            onEdit={openEditForm}
            onFilterChange={(type, search) => updateFilters(search, type)}
            onPageChange={setPage}
            onSearchChange={updateFilters}
          />
        )}
      </div>

      {pendingDelete && (
        <DeleteTransactionDialog
          transaction={pendingDelete}
          onCancel={() => setPendingDelete(null)}
          onConfirm={handleDelete}
        />
      )}

      {formOpen ? (
        <TransactionForm
          key={editingTransaction?.id ?? 'new-transaction'}
          cardAccounts={cardAccounts}
          cashAccount={cashAccount}
          categories={categories}
          dismissDisabled={saving}
          getRecentCategoryIds={getRecentCategoryIds}
          lentAccounts={lentAccounts}
          optionsLoading={optionsLoading}
          retryOptions={retryOptions}
          saving={saving}
          transaction={editingTransaction}
          walletAccounts={walletAccounts}
          onClose={closeForm}
          onSubmit={handleFormSubmit}
        />
      ) : null}
    </>
  )
}
