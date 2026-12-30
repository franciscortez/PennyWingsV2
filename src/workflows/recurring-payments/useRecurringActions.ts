import { useMutation, useQueryClient } from '@tanstack/react-query'

import {
  changeRecurring,
  createRecurringSchedule,
  linkRecurringPayment,
  recordRecurringPayment,
  updateRecurringOccurrence,
  updateRecurringSchedule,
} from '@/features/recurring/api'
import { recurringKeys } from '@/features/recurring/model'
import { AppError } from '@/shared/lib/errors'
import { invalidateDebtCaches, invalidateTransactionCaches } from '@/workflows/financial-cache/invalidate-financial-caches'

export function useRecurringActions(userId: string) {
  const client = useQueryClient()
  const refreshPlans = () => client.invalidateQueries({ queryKey: recurringKeys.all(userId) })
  const refreshAfterRejection = (error: Error) => {
    if (error instanceof AppError && error.code) void refreshPlans()
  }
  const plan = { onSuccess: refreshPlans, onError: refreshAfterRejection }

  const create = useMutation({ mutationFn: createRecurringSchedule, ...plan })
  const editFuture = useMutation({ mutationFn: updateRecurringSchedule, ...plan })
  const editOne = useMutation({ mutationFn: updateRecurringOccurrence, ...plan })
  const change = useMutation({ mutationFn: changeRecurring, ...plan })
  const record = useMutation({
    mutationFn: recordRecurringPayment,
    onSuccess: (_result, payment) => Promise.all([
      payment.categoryId ? invalidateTransactionCaches(client, userId) : invalidateDebtCaches(client, userId),
      client.invalidateQueries({ queryKey: recurringKeys.all(userId) }, { cancelRefetch: false }),
    ]),
    onError: refreshAfterRejection,
  })
  const link = useMutation({
    mutationFn: linkRecurringPayment,
    onSuccess: () => Promise.all([
      refreshPlans(),
      client.invalidateQueries({ queryKey: recurringKeys.candidateQueries(userId) }),
    ]),
    onError: refreshAfterRejection,
  })

  return { change, create, editFuture, editOne, link, record }
}
