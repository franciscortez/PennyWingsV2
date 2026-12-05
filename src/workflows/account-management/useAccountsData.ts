import { useCallback } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { useAccountsQuery } from '@/features/accounts'
import { AppError } from '@/shared/lib/errors'
import { accountsKeys } from '@/features/accounts/model'
import { invalidateAccountCaches } from '@/workflows/financial-cache/invalidate-financial-caches'
import {
  archiveAccount as archiveAccountService,
  createAccount,
  setAccountHidden as setAccountHiddenService,
  updateAccount as updateAccountService,
} from '@/features/accounts/api'
import { emptyAccountsData } from '@/features/accounts/model'
import type { AccountCreateValues, AccountKind, AccountUpdateValues } from '@/features/accounts/model'

export function useAccountsData(userId: string | undefined) {
  const queryClient = useQueryClient()

  const accountsQuery = useAccountsQuery(userId)

  const reload = useCallback(async () => {
    if (!userId) {
      return
    }

    await queryClient.invalidateQueries({
      queryKey: accountsKeys.all(userId),
    })
  }, [queryClient, userId])

  const refreshAccountCaches = useCallback(async () => {
    if (!userId) {
      return
    }

    await invalidateAccountCaches(queryClient, userId)
  }, [queryClient, userId])

  const addMutation = useMutation({
    mutationFn: async (values: AccountCreateValues) => {
      if (!userId) {
        throw new Error('No user logged in.')
      }

      await createAccount(userId, values)
    },
    onSuccess: refreshAccountCaches,
  })

  const editMutation = useMutation({
    mutationFn: async ({
      accountId,
      values,
    }: {
      accountId: string
      values: AccountUpdateValues
    }) => {
      if (!userId) {
        throw new Error('No user logged in.')
      }

      await updateAccountService(userId, accountId, values)
    },
    onSuccess: refreshAccountCaches,
  })

  const archiveMutation = useMutation({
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

      await archiveAccountService(userId, accountId, kind)
    },
    onSuccess: refreshAccountCaches,
  })

  const hideMutation = useMutation({
    mutationFn: async ({
      accountId,
      hidden,
      kind,
    }: {
      accountId: string
      hidden: boolean
      kind: AccountKind
    }) => {
      if (!userId) {
        throw new Error('No user logged in.')
      }

      await setAccountHiddenService(userId, accountId, kind, hidden)
    },
    onSuccess: refreshAccountCaches,
  })

  const addAccount = useCallback(
    async (values: AccountCreateValues) => {
      try {
        await addMutation.mutateAsync(values)
        return { error: null }
      } catch (error) {
        return { error: AppError.from(error, 'Unable to create account.') }
      }
    },
    [addMutation],
  )

  const editAccount = useCallback(
    async (accountId: string, values: AccountUpdateValues) => {
      try {
        await editMutation.mutateAsync({ accountId, values })
        return { error: null }
      } catch (error) {
        return { error: AppError.from(error, 'Unable to update account.') }
      }
    },
    [editMutation],
  )

  const archiveAccount = useCallback(
    async (accountId: string, kind: AccountKind) => {
      try {
        await archiveMutation.mutateAsync({ accountId, kind })
        return { error: null }
      } catch (error) {
        return { error: AppError.from(error, 'Unable to archive account.') }
      }
    },
    [archiveMutation],
  )

  const setHidden = useCallback(
    async (accountId: string, kind: AccountKind, hidden: boolean) => {
      try {
        await hideMutation.mutateAsync({ accountId, hidden, kind })
        return { error: null }
      } catch (error) {
        return {
          error: AppError.from(error, 'Unable to update account visibility.'),
        }
      }
    },
    [hideMutation],
  )

  const error =
    accountsQuery.error instanceof Error
      ? accountsQuery.error.message
      : accountsQuery.error
        ? 'Unable to load accounts.'
        : null
  const data = accountsQuery.data ?? emptyAccountsData

  return {
    hasLoadedData: accountsQuery.data !== undefined,
    ...(userId ? data : emptyAccountsData),
    addAccount,
    archiveAccount,
    archivingId: archiveMutation.isPending
      ? (archiveMutation.variables?.accountId ?? null)
      : null,
    editAccount,
    error: userId ? error : null,
    loading: userId ? accountsQuery.isLoading : false,
    reload,
    setHidden,
    saving: addMutation.isPending || editMutation.isPending,
  }
}

