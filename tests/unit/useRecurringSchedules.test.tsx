import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import type { PropsWithChildren } from 'react'
import { describe, expect, it } from 'vitest'

import { useRecurringSchedules } from '@/features/recurring'
import { server } from '../mocks/server'

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } })
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

describe('recurring schedule cache', () => {
  it('never shows the previous user’s schedules while loading or denying a different user', async () => {
    server.use(
      http.post('*/rest/v1/rpc/sync_recurring_occurrences_checked', () => new HttpResponse(null, { status: 204 })),
      http.get('*/rest/v1/recurring_payments', () => HttpResponse.json([])),
      http.get('*/rest/v1/recurring_occurrences', () => HttpResponse.json([
        { id: 'occ-1', schedule_id: 'plan', sequence_no: 1, due_date: '2026-12-30', amount: 549, note: null },
      ])),
      http.get('*/rest/v1/recurring_schedules', ({ request }) => {
        if (new URL(request.url).searchParams.get('user_id') !== 'eq.owner') {
          return HttpResponse.json({ message: 'Access denied' }, { status: 403 })
        }
        return HttpResponse.json([{ id: 'plan', user_id: 'owner', name: 'Cinema pass', amount: 549 }])
      }),
    )
    const { result, rerender } = renderHook(userId => useRecurringSchedules(userId), {
      initialProps: 'owner', wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.data?.[0]?.name).toBe('Cinema pass'))
    rerender('other')
    expect(result.current.data).toBeUndefined()
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.data).toBeUndefined()
  })

  it('synchronizes on return, reconnect and reopening even when the cache is fresh', async () => {
    let pending = 'Internet'
    let synced = ''
    server.use(
      http.post('*/rest/v1/rpc/sync_recurring_occurrences_checked', () => {
        synced = pending
        return new HttpResponse(null, { status: 204 })
      }),
      http.get('*/rest/v1/recurring_payments', () => HttpResponse.json([])),
      http.get('*/rest/v1/recurring_occurrences', () => HttpResponse.json([
        { id: 'occ-1', schedule_id: 'plan', sequence_no: 1, due_date: '2026-12-30', amount: 549, note: null },
      ])),
      http.get('*/rest/v1/recurring_schedules', () => HttpResponse.json([
        { id: 'plan', user_id: 'owner', name: synced, amount: 549 },
      ])),
    )
    const wrapper = createWrapper()
    const { result, unmount } = renderHook(() => useRecurringSchedules('owner'), { wrapper })
    await waitFor(() => expect(result.current.data?.[0]?.name).toBe('Internet'))
    pending = 'Music'
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    await waitFor(() => expect(result.current.data?.[0]?.name).toBe('Music'))
    pending = 'Films'
    act(() => window.dispatchEvent(new Event('offline')))
    act(() => window.dispatchEvent(new Event('online')))
    await waitFor(() => expect(result.current.data?.[0]?.name).toBe('Films'))
    unmount()
    pending = 'Books'
    const reopened = renderHook(() => useRecurringSchedules('owner'), { wrapper })
    await waitFor(() => expect(reopened.result.current.data?.[0]?.name).toBe('Books'))
  })
})
