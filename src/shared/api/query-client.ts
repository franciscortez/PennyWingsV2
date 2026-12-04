import { MutationCache, QueryClient } from '@tanstack/react-query'
import { assertOnline, handleWriteError } from '@/shared/lib/connectivity'

const cacheMinutes = 5

export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onMutate: (_variables, mutation) => assertOnline(mutation.options.meta?.readOnly !== true),
    onError: (error, _variables, _result, mutation) => {
      if (mutation.options.meta?.readOnly !== true) handleWriteError(error)
    },
  }),
  defaultOptions: {
    mutations: { networkMode: 'always', retry: false },
    queries: {
      // Fail offline reads instead of pausing them for an automatic reconnect replay.
      networkMode: 'always',
      gcTime: 30 * 60 * 1000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      retry: (failureCount) => navigator.onLine && failureCount < 1,
      staleTime: cacheMinutes * 60 * 1000,
    },
  },
})
