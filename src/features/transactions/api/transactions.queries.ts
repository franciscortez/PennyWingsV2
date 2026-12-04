import { keepPreviousData } from '@tanstack/react-query'

import { emptyTransactionsListData, fetchTransactions } from '@/features/transactions/api/transactions.service'
import { transactionKeys } from '@/features/transactions/model/transactions.keys'
import type { TransactionFilterType, TransactionsListData } from '@/features/transactions/model/transactions.types'

export type TransactionQueryOptions = {
  page: number
  pageSize: number
  search: string
  type: TransactionFilterType
  userId: string | undefined
}

export function transactionsListOptions({
  page,
  pageSize,
  search,
  type,
  userId,
}: TransactionQueryOptions) {
  return {
    enabled: Boolean(userId),
    placeholderData: keepPreviousData<TransactionsListData>,
    queryFn: () =>
      userId
        ? fetchTransactions({
            page,
            pageSize,
            search,
            type,
            userId,
          })
        : emptyTransactionsListData,
    queryKey: transactionKeys.list(userId ?? 'anonymous', {
      page,
      pageSize,
      search,
      type,
    }),
  }
}
