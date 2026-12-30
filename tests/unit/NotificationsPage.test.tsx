import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Notifications from '@/pages/notifications/Notifications'
import { alerts } from '@/shared/lib/alert'
import { ConnectionFeedbackProvider } from '@/shared/ui/ConnectionFeedbackProvider'
import { NotificationBell } from '@/workflows/notifications/NotificationBell'
import { occurrenceRow, planRow } from '../helpers/recurringRows'
import { server } from '../mocks/server'

vi.mock('@/features/auth', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }))
vi.mock('@/shared/hooks/useFinancialDate', () => ({ useFinancialDate: () => '2027-01-15' }))
vi.mock('@/shared/lib/alert', () => ({ alerts: { error: vi.fn() } }))

type Item = { kind: string, id: string, revision: string }
type Call = { p_items: Item[], p_action: string, p_until?: string }

function mockInbox(count: number, values: Partial<ReturnType<typeof planRow>> = {}) {
  const calls: Call[] = []
  const states = new Map<string, Record<string, unknown>>()
  const plans = Array.from({ length: count }, (_, i) => planRow({ id: `plan-${i}`, name: `Bill ${String(i + 1).padStart(4, '0')}`, ...values }))
  const occurrences = plans.map((plan, i) => occurrenceRow({ id: String(i).padStart(4, '0'), schedule_id: plan.id, due_date: '2027-01-15' }))
  const page = <T extends { id: string }>(rows: T[]) => ({ request }: { request: Request }) => {
    const params = new URL(request.url).searchParams
    const cursor = params.get('id')?.slice(3) ?? ''
    return HttpResponse.json([...rows].sort((a, b) => a.id < b.id ? -1 : 1).filter(row => row.id > cursor).slice(0, Number(params.get('limit') ?? 1000)))
  }
  server.use(
    http.post('*/rest/v1/rpc/sync_recurring_occurrences_checked', () => new HttpResponse(null, { status: 204 })),
    http.get('*/rest/v1/recurring_schedules', page(plans)),
    http.get('*/rest/v1/recurring_occurrences', page(occurrences)),
    http.get('*/rest/v1/recurring_payments', () => HttpResponse.json([])),
    http.get('*/rest/v1/debts', () => HttpResponse.json([])),
    http.get('*/rest/v1/reminder_states', args => page([...states.values()] as { id: string }[])(args)),
    http.post('*/rest/v1/rpc/set_reminder_states_checked', async ({ request }) => {
      const call = await request.json() as Call
      calls.push(call)
      for (const item of call.p_items) {
        states.set(item.id, {
          id: item.id, occurrence_id: item.id, debt_id: null, revision: item.revision,
          read_at: call.p_action === 'read' || call.p_action === 'dismiss' ? 'now' : null,
          dismissed_at: call.p_action === 'dismiss' ? 'now' : null,
          snoozed_until: call.p_until ?? null,
        })
      }
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return { calls, occurrences }
}

function renderInbox(path = '/notifications') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ConnectionFeedbackProvider>
        <MemoryRouter initialEntries={[path]}><NotificationBell /><Notifications /></MemoryRouter>
      </ConnectionFeedbackProvider>
    </QueryClientProvider>,
  )
}

const setOnline = (value: boolean) => Object.defineProperty(navigator, 'onLine', { configurable: true, value })
beforeEach(() => { setOnline(true); vi.mocked(alerts.error).mockClear() })
afterEach(() => setOnline(true))

describe('Notification center', () => {
  it('shows a calm empty state without a badge', async () => {
    mockInbox(0)
    renderInbox()
    expect(await screen.findByRole('heading', { name: 'You’re all caught up' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Notifications' })).toHaveTextContent('')
  })

  it('dismisses one reminder, moves focus to the next, and restores it from the archive', async () => {
    const { calls } = mockInbox(2)
    const user = userEvent.setup()
    renderInbox()
    await user.click(await screen.findByRole('button', { name: 'Dismiss Bill 0001' }))
    expect(screen.queryByRole('heading', { name: /Bill 0001/ })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Bill 0002/ })).toHaveFocus()
    expect(screen.getAllByRole('status').some(node => node.textContent?.includes('Bill 0001 dismissed'))).toBe(true)
    expect(screen.getByRole('link', { name: 'Notifications, 1 unread' })).toHaveTextContent('1')
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]).toEqual({ p_action: 'dismiss', p_items: [{ kind: 'occurrence', id: '0000', revision: 'today:2027-01-15:54900:0' }] })

    await user.click(screen.getByRole('radio', { name: 'Archived (1)' }))
    await user.click(screen.getByRole('button', { name: 'Restore Bill 0001' }))
    expect(await screen.findByRole('heading', { name: 'Nothing archived' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Notifications' })).toHaveFocus()
  })

  it('snoozes until tomorrow and toggles read state', async () => {
    const { calls } = mockInbox(1)
    const user = userEvent.setup()
    renderInbox()
    await user.click(await screen.findByRole('button', { name: 'Mark Bill 0001 as read' }))
    expect(await screen.findByRole('button', { name: 'Mark Bill 0001 as unread' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Notifications, all read' })).toHaveTextContent('')
    await user.click(screen.getByText('Snooze'))
    await user.click(screen.getByRole('button', { name: 'Until tomorrow' }))
    await user.click(screen.getByRole('radio', { name: 'Archived (1)' }))
    expect(screen.getByText('Snoozed until Jan 16, 2027')).toBeVisible()
    await waitFor(() => expect(calls.map(call => [call.p_action, call.p_until])).toEqual([['read', undefined], ['snooze', '2027-01-16']]))
  })

  it('keeps accurate totals while paging 1,003 reminders and marks them read in safe batches', async () => {
    const { calls } = mockInbox(1003)
    const user = userEvent.setup()
    renderInbox()
    const bell = await screen.findByRole('link', { name: 'Notifications, 1,003 unread' })
    expect(bell).toHaveTextContent('99+')
    expect(screen.getAllByRole('article')).toHaveLength(50)
    expect(screen.getByText('Showing 50 of 1,003')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Show 50 more' }))
    expect(screen.getAllByRole('article')).toHaveLength(100)
    await user.click(screen.getByRole('button', { name: 'Mark all as read' }))
    await waitFor(() => expect(calls.map(call => call.p_items.length)).toEqual([500, 500, 3]))
    expect(await screen.findByRole('link', { name: 'Notifications, all read' })).toHaveTextContent('')
  }, 20_000)

  it('restores the row and explains when an update fails', async () => {
    mockInbox(1)
    server.use(http.post('*/rest/v1/rpc/set_reminder_states_checked', () => HttpResponse.json({ message: 'nope' }, { status: 500 })))
    const user = userEvent.setup()
    renderInbox()
    await user.click(await screen.findByRole('button', { name: 'Dismiss Bill 0001' }))
    expect(await screen.findByRole('heading', { name: /Bill 0001/ })).toBeVisible()
    expect(alerts.error).toHaveBeenCalledOnce()
  })

  it('separates a load failure from being offline', async () => {
    mockInbox(1)
    server.use(http.get('*/rest/v1/reminder_states', () => HttpResponse.json({ message: 'down' }, { status: 500 })))
    const { unmount } = renderInbox()
    expect(await screen.findByRole('heading', { name: 'Notifications are unavailable' })).toBeVisible()
    expect(within(screen.getByRole('alert')).getByRole('button', { name: 'Retry' })).toBeEnabled()
    unmount()
    setOnline(false)
    renderInbox()
    expect(await screen.findByRole('heading', { name: 'Reconnect to load this page' })).toBeVisible()
  })
})
