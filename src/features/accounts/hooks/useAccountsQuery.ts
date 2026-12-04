import { useQuery } from '@tanstack/react-query'

import { fetchAccounts } from '@/features/accounts/api/accounts.service'
import { accountsKeys } from '@/features/accounts/model/accounts.keys'
import { emptyAccountsData } from '@/features/accounts/model/accounts.types'

export function useAccountsQuery(userId: string | undefined, enabled = true) {
  return useQuery({
    enabled: Boolean(userId) && enabled,
    queryFn: () => (userId ? fetchAccounts(userId) : emptyAccountsData),
    queryKey: accountsKeys.all(userId ?? 'anonymous'),
  })
}
