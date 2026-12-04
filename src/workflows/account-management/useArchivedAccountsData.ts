import { useCallback } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { AppError } from '@/shared/lib/errors'
import { accountsKeys } from '@/features/accounts/model'
import { invalidateAccountCaches } from '@/workflows/financial-cache/invalidate-financial-caches'
import {
  deleteArchivedAccount as deleteArchivedAccountService,
  fetchArchivedAccounts,
  restoreAccount as restoreAccountService,
} from '@/features/accounts/api'
import { emptyAccountsData } from '@/features/accounts/model'
import type { AccountKind } from '@/features/accounts/model'

export function useArchivedAccountsData(userId: string | undefined) {
  const queryClient = useQueryClient()

  const archivedAccountsQuery = useQuery({
    enabled: Boolean(userId),
    queryFn: () => (userId ? fetchArchivedAccounts(userId) : emptyAccountsData),
    queryKey: accountsKeys.archived(userId ?? 'anonymous'),
  })

  const refreshAccountCaches = useCallback(async () => {
    if (!userId) {
      return
    }

    await invalidateAccountCaches(queryClient, userId)
  }, [queryClient, userId])

  const restoreMutation = useMutation({
    mutationFn: async ({
      accountId,
      kind,
    }: {
      accountId: string
      kind: AccountKind
    }) => {
      if (!userId) {
        throw new Error('No user logged in.')
      }

      await restoreAccountService(userId, accountId, kind)
    },
    onSuccess: refreshAccountCaches,
  })

  const deleteMutation = useMutation({
    mutationFn: async ({
      accountId,
      kind,
    }: {
      accountId: string
      kind: AccountKind
    }) => {
      if (!userId) {
        throw new Error('No user logged in.')
      }

      await deleteArchivedAccountService(userId, accountId, kind)
    },
    onSuccess: refreshAccountCaches,
  })

  const restoreAccount = useCallback(
    async (accountId: string, kind: AccountKind) => {
      try {
        await restoreMutation.mutateAsync({ accountId, kind })
        return { error: null }
      } catch (error) {
        return { error: AppError.from(error, 'Unable to restore account.') }
      }
    },
    [restoreMutation],
  )

  const deleteArchivedAccount = useCallback(
    async (accountId: string, kind: AccountKind) => {
      try {
        await deleteMutation.mutateAsync({ accountId, kind })
        return { error: null }
      } catch (error) {
        return {
          error: AppError.from(error, 'Unable to permanently delete account.'),
        }
      }
    },
    [deleteMutation],
  )

  const error =
    archivedAccountsQuery.error instanceof Error
      ? archivedAccountsQuery.error.message
      : archivedAccountsQuery.error
        ? 'Unable to load archived accounts.'
        : null
  const data = archivedAccountsQuery.data ?? emptyAccountsData

  return {
    ...(userId ? data : emptyAccountsData),
    deleteArchivedAccount,
    deletingId: deleteMutation.isPending
      ? (deleteMutation.variables?.accountId ?? null)
      : null,
    error: userId ? error : null,
    loading: userId ? archivedAccountsQuery.isLoading : false,
    restoreAccount,
    restoringId: restoreMutation.isPending
      ? (restoreMutation.variables?.accountId ?? null)
      : null,
  }
}
