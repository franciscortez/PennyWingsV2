import type { TransactionFilterType } from '@/features/transactions/model/transactions.types'

export const transactionKeys = {
  all: (userId: string) => ['transactions', userId] as const,
  list: (
    userId: string,
    params: {
      page: number
      pageSize: number
      search: string
      type: TransactionFilterType
    },
  ) =>
    [
      ...transactionKeys.all(userId),
      'list',
      params.page,
      params.pageSize,
      params.search,
      params.type,
    ] as const,
}
