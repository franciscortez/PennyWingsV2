import { useQuery } from '@tanstack/react-query'

import { transactionsListOptions, type TransactionQueryOptions } from '@/features/transactions/api/transactions.queries'

export function useTransactions(options: TransactionQueryOptions) {
  return useQuery(transactionsListOptions(options))
}
