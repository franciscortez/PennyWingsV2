import { useQuery } from '@tanstack/react-query'

import { fetchPaymentCandidates } from '@/features/recurring/api/recurring.service'
import { recurringKeys } from '@/features/recurring/model/recurring.keys'

export function usePaymentCandidates(userId: string, occurrenceId: string) {
  return useQuery({
    queryKey: recurringKeys.candidates(userId, occurrenceId),
    queryFn: () => fetchPaymentCandidates(occurrenceId),
    enabled: Boolean(userId),
    staleTime: 0,
  })
}
