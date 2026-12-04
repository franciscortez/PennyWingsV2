import { useMutation } from '@tanstack/react-query'

import { deleteTransaction as deleteTransactionService } from '@/features/transactions/api/transactions.service'
import type { Transaction } from '@/features/transactions/model/transactions.types'

export function useDeleteTransaction(
  userId: string | undefined,
  onSuccess: () => Promise<void>,
) {
  return useMutation({
    mutationFn: async (transaction: Transaction) => {
      if (!userId) {
        throw new Error('No user logged in.')
      }

      await deleteTransactionService(transaction.id)
    },
    onSuccess,
  })
}
