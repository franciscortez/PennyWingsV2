import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { useTransactionComposer } from '@/workflows/record-transaction/useTransactionComposer'
import { AppError } from '@/shared/lib/errors'
import { transactionKeys } from '@/features/transactions/model'
import { emptyTransactionsListData } from '@/features/transactions/api'
import { useDeleteTransaction } from '@/features/transactions'
import { useTransactions } from '@/features/transactions'
import { useUpdateTransaction } from '@/features/transactions'
import type { Transaction, TransactionFilterType, TransactionFormValues } from '@/features/transactions/model'

type UseTransactionsDataOptions = {
  page: number
  pageSize: number
  search: string
  type: TransactionFilterType
  userId: string | undefined
}

export function useTransactionsData({
  page,
  pageSize,
  search,
  type,
  userId,
}: UseTransactionsDataOptions) {
  const queryClient = useQueryClient()

  const transactionsQuery = useTransactions({ page, pageSize, search, type, userId })

  const {
    accountsError,
    buildMutationValues,
    cardAccounts,
    cashAccount,
    categories,
    categoriesError,
    createTransaction,
    creating,
    lentAccounts,
    optionsLoading,
    retryOptions,
    refreshTransactionCaches,
    walletAccounts,
  } = useTransactionComposer(userId)

  const reload = useCallback(async () => {
    if (!userId) {
      return
    }

    await queryClient.invalidateQueries({
      queryKey: transactionKeys.all(userId),
    })
  }, [queryClient, userId])

  const listData = transactionsQuery.data ?? emptyTransactionsListData
  const error =
    transactionsQuery.error instanceof Error
      ? transactionsQuery.error.message
      : categoriesError instanceof Error
        ? categoriesError.message
        : accountsError instanceof Error
          ? accountsError.message
          : transactionsQuery.error || categoriesError || accountsError
            ? 'Unable to load transactions.'
            : null

  const updateMutation = useUpdateTransaction(userId, buildMutationValues, refreshTransactionCaches)
  const deleteMutation = useDeleteTransaction(userId, refreshTransactionCaches)

  const updateTransaction = useCallback(
    async (transaction: Transaction, values: TransactionFormValues) => {
      try {
        await updateMutation.mutateAsync({ transaction, values })
        return { error: null }
      } catch (error) {
        return {
          error: AppError.from(error, 'Unable to update transaction.'),
        }
      }
    },
    [updateMutation],
  )

  const removeTransaction = useCallback(
    async (transaction: Transaction) => {
      try {
        await deleteMutation.mutateAsync(transaction)
        return { error: null }
      } catch (error) {
        return {
          error: AppError.from(error, 'Unable to delete transaction.'),
        }
      }
    },
    [deleteMutation],
  )

  return {
    ...listData,
    cardAccounts,
    cashAccount,
    categories,
    createTransaction,
    deletingId: deleteMutation.isPending
      ? (deleteMutation.variables?.id ?? null)
      : null,
    error: userId ? error : null,
    lentAccounts,
    loading: userId ? transactionsQuery.isLoading : false,
    hasLoadedData: transactionsQuery.data !== undefined && !transactionsQuery.isPlaceholderData,
    ledgerUnavailable: Boolean(userId && transactionsQuery.isError && transactionsQuery.data === undefined),
    optionsLoading,
    retryOptions,
    reload,
    removeTransaction,
    saving: creating || updateMutation.isPending,
    updateTransaction,
    walletAccounts,
  }
}
