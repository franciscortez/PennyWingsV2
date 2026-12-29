import { useCallback, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { useAccountsQuery } from '@/features/accounts'
import { AppError } from '@/shared/lib/errors'
import { categoriesKeys } from '@/features/categories/model'
import { invalidateTransactionCaches } from '@/workflows/financial-cache/invalidate-financial-caches'
import { fetchCategories } from '@/features/categories/api'
import { toTransactionMutationValues } from '@/features/transactions/api'
import { useCreateTransaction } from '@/features/transactions'
import type { Account } from '@/features/accounts/model'
import type { TransactionCategory } from '@/features/categories/model'
import type { TransactionFormValues } from '@/features/transactions/model'

// Stable fallbacks: a fresh `[]` per render would defeat every memo below.
const noAccounts: Account[] = []
const noCategories: TransactionCategory[] = []

type UseTransactionComposerOptions = {
  /** Defer the option queries until a composer is actually about to open. */
  enabled?: boolean
}

/**
 * Everything needed to record a new transaction without the paged Activity
 * list: the form's options (categories and transactable accounts), the mapping
 * from form values to the RPC payload, and the create mutation. Activity and
 * the global mobile quick-add share it, and the same query keys, so both write
 * through one path and see one cache.
 */
export function useTransactionComposer(
  userId: string | undefined,
  { enabled = true }: UseTransactionComposerOptions = {},
) {
  const queryClient = useQueryClient()
  const queriesEnabled = Boolean(userId) && enabled

  const categoriesQuery = useQuery({
    enabled: queriesEnabled,
    queryFn: () => (userId ? fetchCategories(userId) : []),
    queryKey: categoriesKeys.all(userId ?? 'anonymous'),
  })

  const accountsQuery = useAccountsQuery(userId, enabled)

  const refreshTransactionCaches = useCallback(async () => {
    if (!userId) {
      return
    }

    await invalidateTransactionCaches(queryClient, userId)
  }, [queryClient, userId])

  const categories = categoriesQuery.data ?? noCategories
  const accounts = accountsQuery.data?.accounts ?? noAccounts

  // Memoized so the account lists keep their identity between renders and the
  // transaction form does not see "new" props on every parent update.
  const { cardAccounts, cashAccount, lentAccounts, walletAccounts } = useMemo(() => {
    const transactableAccounts = accounts.filter((account) => account.canTransact)

    return {
      cardAccounts: transactableAccounts.filter((account) => account.kind === 'card'),
      cashAccount:
        transactableAccounts.find((account) => account.kind === 'cash') ?? null,
      lentAccounts: transactableAccounts.filter((account) => account.kind === 'lent'),
      walletAccounts: transactableAccounts.filter((account) => account.kind === 'wallet'),
    }
  }, [accounts])

  const buildMutationValues = useCallback(
    (values: TransactionFormValues) => toTransactionMutationValues(values, cashAccount?.id ?? null),
    [cashAccount?.id],
  )
  const createMutation = useCreateTransaction(userId, buildMutationValues, refreshTransactionCaches)

  const createTransaction = useCallback(
    async (values: TransactionFormValues) => {
      try {
        await createMutation.mutateAsync(values)
        return { error: null }
      } catch (error) {
        return {
          error: AppError.from(error, 'Unable to save transaction.'),
        }
      }
    },
    [createMutation],
  )

  return {
    buildMutationValues,
    cardAccounts,
    cashAccount,
    categories,
    categoriesError: categoriesQuery.error,
    accountsError: accountsQuery.error,
    retryOptions: (accountsQuery.isLoadingError || categoriesQuery.isLoadingError)
      ? () => {
          if (accountsQuery.isLoadingError) void accountsQuery.refetch()
          if (categoriesQuery.isLoadingError) void categoriesQuery.refetch()
        }
      : undefined,
    createTransaction,
    creating: createMutation.isPending,
    lentAccounts,
    optionsLoading: queriesEnabled
      ? categoriesQuery.isLoading || accountsQuery.isLoading
      : false,
    refreshTransactionCaches,
    walletAccounts,
  }
}
