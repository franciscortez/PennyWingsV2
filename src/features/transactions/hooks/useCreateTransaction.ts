import { useMutation } from '@tanstack/react-query'

import { createTransaction } from '@/features/transactions/api/transactions.mutations'
import type { TransactionFormValues, TransactionMutationValues } from '@/features/transactions/model/transactions.types'

export function useCreateTransaction(
  userId: string | undefined,
  buildMutationValues: (values: TransactionFormValues) => TransactionMutationValues,
  onSuccess: () => Promise<void>,
) {
  return useMutation({
    mutationFn: async (values: TransactionFormValues) => {
      if (!userId) {
        throw new Error('No user logged in.')
      }

      await createTransaction(buildMutationValues(values))
    },
    onSuccess,
  })
}
