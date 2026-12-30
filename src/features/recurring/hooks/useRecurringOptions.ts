import { useQuery } from '@tanstack/react-query'

import { useAccountsQuery } from '@/features/accounts'
import { fetchCategories } from '@/features/categories/api'
import { categoriesKeys } from '@/features/categories/model'

export function useRecurringOptions(userId: string, enabled: boolean) {
  const accounts = useAccountsQuery(userId, enabled)
  const categories = useQuery({
    enabled: Boolean(userId) && enabled,
    queryKey: categoriesKeys.all(userId),
    queryFn: () => fetchCategories(userId),
    select: values => values.filter(category => category.type === 'expense'),
  })
  const sources = accounts.data?.accounts.filter(account =>
    account.userId === userId && account.accessRole === 'owner' &&
    account.isActive && account.status === 'active' && !account.isHidden &&
    account.kind !== 'lent' && account.accountType !== 'lent',
  ) ?? []

  return { accounts, categories, sources }
}
