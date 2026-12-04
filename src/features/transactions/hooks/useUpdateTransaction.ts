import { useMutation } from '@tanstack/react-query'

import { updateTransaction as updateTransactionService } from '@/features/transactions/api/transactions.service'
import type { Transaction, TransactionFormValues, TransactionMutationValues } from '@/features/transactions/model/transactions.types'

export function useUpdateTransaction(
  userId: string | undefined,
  buildMutationValues: (values: TransactionFormValues) => TransactionMutationValues,
  onSuccess: () => Promise<void>,
) {
  return useMutation({
    mutationFn: async ({
      transaction,
      values,
    }: {
      transaction: Transaction
      values: TransactionFormValues
    }) => {
      if (!userId) {
        throw new Error('No user logged in.')
      }

      const mutationValues = buildMutationValues(values)
      await updateTransactionService(transaction.id, mutationValues)
    },
    onSuccess,
  })
}
