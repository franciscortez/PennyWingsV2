import { StrictMode, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'

import ErrorBoundary from '@/app/layouts/ErrorBoundary'
import { queryClient } from '@/shared/api/query-client'
import { ThemeProvider } from '@/shared/ui/ThemeProvider'

export function RootProviders({ children }: { children: ReactNode }) {
  return (
    <StrictMode>
      <ThemeProvider>
        <ErrorBoundary>
          <QueryClientProvider client={queryClient}>
            {children}
          </QueryClientProvider>
        </ErrorBoundary>
      </ThemeProvider>
    </StrictMode>
  )
}
