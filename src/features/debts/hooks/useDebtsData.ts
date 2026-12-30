import { useCallback, useMemo } from 'react'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'

import { debtsKeys } from '@/features/debts/model/debts.keys'
import { getDebtUrgency } from '@/features/debts/model/debtUrgency'
import { useFinancialDate } from '@/shared/hooks/useFinancialDate'
import { AppError } from '@/shared/lib/errors'
import {
  addDebtCharge as addDebtChargeService,
  archiveDebt as archiveDebtService,
  createDebt,
  fetchDebtCharges,
  fetchDebtPayments,
  fetchDebts,
  fetchLinkedDebtHistory,
  payDebt as payDebtService,
  removeDebt as removeDebtService,
  reverseDebtPayment as reverseDebtPaymentService,
  unarchiveDebt as unarchiveDebtService,
  updateDebt as updateDebtService,
  voidDebtCharge as voidDebtChargeService,
} from '@/features/debts/api/debts.service'
import type {
  Debt,
  DebtChargeValues,
  DebtCreateValues,
  DebtPayMutationValues,
  DebtStatus,
  DebtSummaryStats,
  DebtUpdateValues,
} from '@/features/debts/model/debts.types'

export function useDebtsData(
  userId: string | undefined,
  invalidateCaches: (client: QueryClient, userId: string) => Promise<unknown>,
  statusFilter: DebtStatus | 'all' = 'all',
  linkedPaymentId?: string | null,
) {
  const queryClient = useQueryClient()

  const debtsQuery = useQuery({
    enabled: Boolean(userId),
    // Switching the status filter keeps the current list on screen until the
    // new one arrives, instead of flashing the page skeleton.
    placeholderData: keepPreviousData,
    queryFn: () => fetchDebts(statusFilter),
    queryKey: [...debtsKeys.all(userId ?? 'anonymous'), statusFilter],
  })

  const paymentsQuery = useQuery({
    enabled: Boolean(userId),
    queryFn: () => fetchDebtPayments(),
    queryKey: debtsKeys.payments(userId ?? 'anonymous'),
  })

  const chargesQuery = useQuery({
    enabled: Boolean(userId),
    queryFn: () => fetchDebtCharges(),
    queryKey: debtsKeys.charges(userId ?? 'anonymous'),
  })

  const linkedHistoryQuery = useQuery({
    enabled: Boolean(userId && linkedPaymentId),
    queryFn: () => linkedPaymentId ? fetchLinkedDebtHistory(linkedPaymentId) : Promise.resolve(null),
    queryKey: [...debtsKeys.history(userId ?? 'anonymous'), linkedPaymentId],
  })

  const refreshDebtCaches = useCallback(async () => {
    if (!userId) return
    await invalidateCaches(queryClient, userId)
  }, [invalidateCaches, queryClient, userId])

  const addMutation = useMutation({
    mutationFn: (values: DebtCreateValues) => createDebt(values),
    onSuccess: refreshDebtCaches,
  })

  const editMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: DebtUpdateValues }) =>
      updateDebtService(id, values),
    onSuccess: refreshDebtCaches,
  })

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveDebtService(id),
    onSuccess: refreshDebtCaches,
  })

  const unarchiveMutation = useMutation({
    mutationFn: (id: string) => unarchiveDebtService(id),
    onSuccess: refreshDebtCaches,
  })

  const removeMutation = useMutation({
    mutationFn: removeDebtService,
    onSuccess: async (_data, id) => {
      if (!userId) return
      queryClient.setQueriesData<Debt[]>({ queryKey: debtsKeys.all(userId) }, (records) =>
        records?.filter((debt) => debt.id !== id),
      )
      await refreshDebtCaches()
    },
  })

  const payMutation = useMutation({
    mutationFn: (values: DebtPayMutationValues) => payDebtService(values),
    onSuccess: refreshDebtCaches,
  })

  const reverseMutation = useMutation({
    mutationFn: ({
      paymentId,
      reason,
    }: {
      paymentId: string
      reason?: string
    }) => reverseDebtPaymentService(paymentId, reason),
    onSuccess: refreshDebtCaches,
  })

  const addChargeMutation = useMutation({
    mutationFn: (values: DebtChargeValues) => addDebtChargeService(values),
    onSuccess: refreshDebtCaches,
  })

  const voidChargeMutation = useMutation({
    mutationFn: ({ chargeId, reason }: { chargeId: string; reason?: string }) =>
      voidDebtChargeService(chargeId, reason),
    onSuccess: refreshDebtCaches,
  })

  const debts = useMemo(() => debtsQuery.data ?? [], [debtsQuery.data])
  const charges = useMemo(() => chargesQuery.data ?? [], [chargesQuery.data])
  const payments = useMemo(() => paymentsQuery.data ?? [], [paymentsQuery.data])

  const today = useFinancialDate()

  const stats = useMemo<DebtSummaryStats>(() => {
    let totalOutstanding = 0
    let totalSettled = 0
    let overdueCount = 0
    let dueSoonCount = 0

    for (const debt of debts) {
      if (debt.status === 'outstanding') {
        totalOutstanding += debt.outstandingAmount
        totalSettled += debt.originalAmount - debt.outstandingAmount

        const urgency = getDebtUrgency(debt, today)
        if (urgency?.status === 'overdue') overdueCount++
        if (urgency?.status === 'today' || urgency?.status === 'upcoming') dueSoonCount++
      } else if (debt.status === 'paid') {
        totalSettled += debt.originalAmount
      }
    }

    return {
      dueSoonCount,
      overdueCount,
      totalCount: debts.length,
      totalOutstanding,
      totalSettled,
    }
  }, [debts, today])

  const runMutation = useCallback(
    async (action: () => Promise<unknown>, fallback: string) => {
      try {
        await action()
        return { error: null }
      } catch (error) {
        return { error: AppError.from(error, fallback) }
      }
    },
    [],
  )

  const addDebt = useCallback(
    (values: DebtCreateValues) =>
      runMutation(() => addMutation.mutateAsync(values), 'Unable to create debt record.'),
    [addMutation, runMutation],
  )

  const editDebt = useCallback(
    (id: string, values: DebtUpdateValues) =>
      runMutation(() => editMutation.mutateAsync({ id, values }), 'Unable to update debt details.'),
    [editMutation, runMutation],
  )

  const archiveDebt = useCallback(
    (id: string) =>
      runMutation(() => archiveMutation.mutateAsync(id), 'Unable to archive this debt.'),
    [archiveMutation, runMutation],
  )

  const unarchiveDebt = useCallback(
    (id: string) =>
      runMutation(() => unarchiveMutation.mutateAsync(id), 'Unable to restore this debt.'),
    [runMutation, unarchiveMutation],
  )

  const payDebt = useCallback(
    (values: DebtPayMutationValues) =>
      runMutation(() => payMutation.mutateAsync(values), 'Unable to complete repayment.'),
    [payMutation, runMutation],
  )

  const removeDebt = (id: string) =>
    runMutation(() => removeMutation.mutateAsync(id), 'Unable to delete this debt.')

  const reversePayment = useCallback(
    (paymentId: string, reason?: string) =>
      runMutation(() => reverseMutation.mutateAsync({ paymentId, reason }), 'Unable to reverse repayment.'),
    [reverseMutation, runMutation],
  )

  const addCharge = useCallback(
    (values: DebtChargeValues) =>
      runMutation(() => addChargeMutation.mutateAsync(values), 'Unable to add purchase.'),
    [addChargeMutation, runMutation],
  )

  const voidCharge = useCallback(
    (chargeId: string, reason?: string) =>
      runMutation(() => voidChargeMutation.mutateAsync({ chargeId, reason }), 'Unable to void purchase.'),
    [runMutation, voidChargeMutation],
  )

  const queryError = debtsQuery.error ?? paymentsQuery.error ?? chargesQuery.error
  const error =
    queryError instanceof Error
      ? queryError.message
      : queryError
        ? 'Unable to load debts.'
        : null

  return {
    addCharge,
    addDebt,
    archiveDebt,
    charges,
    debts,
    dueSoonCount: stats.dueSoonCount,
    hasLoadedData: debtsQuery.data !== undefined && !debtsQuery.isPlaceholderData && paymentsQuery.data !== undefined && chargesQuery.data !== undefined,
    linkedHistory: linkedHistoryQuery.data,
    linkedHistoryPending: Boolean(linkedPaymentId && linkedHistoryQuery.isPending),
    editDebt,
    error: userId ? error : null,
    loading:
      debtsQuery.isLoading || paymentsQuery.isLoading || chargesQuery.isLoading,
    overdueCount: stats.overdueCount,
    payDebt,
    payments,
    reload: refreshDebtCaches,
    removeDebt,
    reversePayment,
    saving:
      addMutation.isPending ||
      editMutation.isPending ||
      archiveMutation.isPending ||
      unarchiveMutation.isPending ||
      removeMutation.isPending ||
      payMutation.isPending ||
      reverseMutation.isPending ||
      addChargeMutation.isPending ||
      voidChargeMutation.isPending,
    totalOutstanding: stats.totalOutstanding,
    totalSettled: stats.totalSettled,
    unarchiveDebt,
    voidCharge,
  }
}
