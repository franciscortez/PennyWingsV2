import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ConnectionFeedbackProvider } from '@/shared/ui/ConnectionFeedbackProvider'
import Recurring from '@/pages/recurring/Recurring'
import { server } from '../mocks/server'

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'owner-1', email: 'owner@example.com' } }),
}))

vi.mock('@/shared/hooks/useFinancialDate', () => ({
  useFinancialDate: () => '2027-01-15',
}))

vi.mock('@/shared/lib/alert', () => ({
  alerts: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}))

function renderRecurring() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0 },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={client}>
      <ConnectionFeedbackProvider>
        <MemoryRouter initialEntries={['/recurring']}>
          <Recurring />
        </MemoryRouter>
      </ConnectionFeedbackProvider>
    </QueryClientProvider>,
  )
}

function mockBaseLookups() {
  server.use(
    http.get('*/rest/v1/categories', () =>
      HttpResponse.json([
        { id: 'cat-bills', name: 'Bills & Utilities', type: 'expense', icon: 'zap', color: '#ec4899' },
        { id: 'cat-salary', name: 'Salary', type: 'income', icon: 'wallet', color: '#10b981' },
      ]),
    ),
    http.get('*/rest/v1/bank_cards', () =>
      HttpResponse.json([
        {
          id: 'card-1',
          user_id: 'owner-1',
          card_name: 'BDO Debit',
          card_type: 'debit',
          last_four: '1234',
          color: '#1e3a8a',
          text_color: '#ffffff',
          balance: 25000,
          is_active: true,
          status: 'active',
        },
      ]),
    ),
    http.get('*/rest/v1/e_wallets', () =>
      HttpResponse.json([
        {
          id: 'wallet-1',
          user_id: 'owner-1',
          wallet_name: 'GCash',
          wallet_type: 'gcash',
          color: '#0052cc',
          text_color: '#ffffff',
          balance: 3500,
          is_active: true,
          status: 'active',
        },
      ]),
    ),
    http.get('*/rest/v1/account_memberships', () => HttpResponse.json([])),
    http.get('*/rest/v1/joint_account_invites', () => HttpResponse.json([])),
  )
}

beforeEach(() => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
  mockBaseLookups()
})

afterEach(() => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
  vi.restoreAllMocks()
})

describe('Recurring payments page', () => {
  it('shows accessible loading state, then error state with working retry', async () => {
    let attempts = 0
    server.use(
      http.post('*/rest/v1/rpc/sync_recurring_occurrences_checked', () => {
        attempts += 1
        if (attempts === 1) {
          return HttpResponse.json({ message: 'Service temporarily down' }, { status: 500 })
        }
        return new HttpResponse(null, { status: 204 })
      }),
      http.get('*/rest/v1/recurring_schedules', () => HttpResponse.json([])),
      http.get('*/rest/v1/recurring_occurrences', () => HttpResponse.json([])),
    )

    const user = userEvent.setup()
    renderRecurring()

    expect(screen.getByLabelText('Loading recurring payments')).toHaveAttribute('aria-busy', 'true')

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByRole('heading', { name: 'Recurring payments are unavailable' })).toBeVisible()

    await user.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'No schedules yet' })).toBeVisible()
  })

  it('shows offline unavailable state when offline before schedules load', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    renderRecurring()
    expect(await screen.findByRole('heading', { name: 'Reconnect to load this page' })).toBeVisible()
  })

  it('displays separate overdue and upcoming totals, groups overdue dates, and opens schedule history', async () => {
    server.use(
      http.post('*/rest/v1/rpc/sync_recurring_occurrences_checked', () => new HttpResponse(null, { status: 204 })),
      http.get('*/rest/v1/recurring_schedules', () =>
        HttpResponse.json([
          {
            id: 'sched-streaming',
            user_id: 'owner-1',
            name: 'Cinema pass',
            amount: 549,
            category_id: 'cat-bills',
            start_date: '2026-11-01',
            card_id: 'card-1',
            wallet_id: null,
            note: 'Family media plan',
            reminder_days: 3,
          },
          {
            id: 'sched-fiber',
            user_id: 'owner-1',
            name: 'Fiber internet',
            amount: 1699,
            category_id: 'cat-bills',
            start_date: '2027-01-20',
            card_id: null,
            wallet_id: 'wallet-1',
            note: null,
            reminder_days: null,
          },
        ]),
      ),
      http.get('*/rest/v1/recurring_occurrences', () =>
        HttpResponse.json([
          { id: 'occ-1', user_id: 'owner-1', schedule_id: 'sched-streaming', sequence_no: 1, due_date: '2026-11-01', amount: 549, note: null },
          { id: 'occ-2', user_id: 'owner-1', schedule_id: 'sched-streaming', sequence_no: 2, due_date: '2026-12-01', amount: 549, note: null },
          { id: 'occ-3', user_id: 'owner-1', schedule_id: 'sched-streaming', sequence_no: 3, due_date: '2027-01-01', amount: 549, note: null },
          { id: 'occ-4', user_id: 'owner-1', schedule_id: 'sched-streaming', sequence_no: 4, due_date: '2027-02-01', amount: 549, note: null },
          { id: 'occ-5', user_id: 'owner-1', schedule_id: 'sched-fiber', sequence_no: 1, due_date: '2027-01-20', amount: 1699, note: null },
          { id: 'occ-6', user_id: 'owner-1', schedule_id: 'sched-fiber', sequence_no: 2, due_date: '2027-02-20', amount: 1699, note: null },
        ]),
      ),
    )

    const user = userEvent.setup()
    renderRecurring()

    const totals = await screen.findByRole('region', { name: 'Recurring payment totals' })
    expect(totals).toHaveTextContent('₱1,647.00')
    expect(totals).toHaveTextContent('3 overdue payments')
    expect(totals).toHaveTextContent('₱3,947.00')
    expect(totals).toHaveTextContent('3 upcoming payments')

    const overdueSection = screen.getByRole('region', { name: 'Overdue schedules' })
    expect(overdueSection).toHaveTextContent('Cinema pass')
    expect(overdueSection).toHaveTextContent('Nov 1, 2026')
    expect(overdueSection).toHaveTextContent('3 overdue dates')
    expect(overdueSection).toHaveTextContent('BDO Debit')

    const upcomingSection = screen.getByRole('region', { name: 'Upcoming schedules' })
    expect(upcomingSection).toHaveTextContent('Fiber internet')
    expect(upcomingSection).toHaveTextContent('Jan 20, 2027')
    expect(upcomingSection).toHaveTextContent('Reminder off')

    await user.click(screen.getByRole('button', { name: 'History for Cinema pass' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cinema pass' })
    expect(dialog).toHaveTextContent('Family media plan')
    expect(dialog).toHaveTextContent('Nov 1, 2026')
    expect(dialog).toHaveTextContent('Dec 1, 2026')
    expect(dialog).toHaveTextContent('Jan 1, 2027')
    expect(dialog).toHaveTextContent('Feb 1, 2027')
    expect(dialog).toHaveTextContent(/No payments recorded yet/i)

    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Cinema pass' })).not.toBeInTheDocument())
  })

  it('creates a ₱549 monthly schedule without mutating financial endpoints', async () => {
    const schedules: Array<Record<string, unknown>> = []
    const occurrences: Array<Record<string, unknown>> = []
    const financialWrites: string[] = []

    server.use(
      http.post('*/rest/v1/rpc/sync_recurring_occurrences_checked', () => new HttpResponse(null, { status: 204 })),
      http.post('*/rest/v1/rpc/create_recurring_schedule_checked', async ({ request }) => {
        const body = await request.json() as Record<string, unknown>
        schedules.push({
          id: body.p_id,
          user_id: 'owner-1',
          name: body.p_name,
          amount: body.p_amount,
          category_id: body.p_category_id,
          start_date: body.p_start_date,
          card_id: body.p_card_id ?? null,
          wallet_id: body.p_wallet_id ?? null,
          note: body.p_note ?? null,
          reminder_days: body.p_reminder_days ?? null,
        })
        occurrences.push({
          id: 'occ-created-1',
          user_id: 'owner-1',
          schedule_id: body.p_id,
          sequence_no: 1,
          due_date: body.p_start_date,
          amount: body.p_amount,
          note: null,
        })
        return HttpResponse.json(String(body.p_id))
      }),
      http.get('*/rest/v1/recurring_schedules', () => HttpResponse.json(schedules)),
      http.get('*/rest/v1/recurring_occurrences', () => HttpResponse.json(occurrences)),
      http.post('*/rest/v1/transactions', () => {
        financialWrites.push('transactions')
        return HttpResponse.json({}, { status: 500 })
      }),
      http.post('*/rest/v1/rpc/create_transaction*', () => {
        financialWrites.push('create_transaction')
        return HttpResponse.json({}, { status: 500 })
      }),
    )

    const user = userEvent.setup()
    renderRecurring()

    await screen.findByRole('heading', { name: 'No schedules yet' })
    await user.click(screen.getByRole('button', { name: 'New schedule' }))

    const dialog = await screen.findByRole('dialog', { name: 'New schedule' })
    await user.type(within(dialog).getByLabelText('Name'), 'Cinema pass')
    await user.type(within(dialog).getByLabelText('Amount (PHP)'), '549')
    await user.selectOptions(within(dialog).getByLabelText('Expense category'), 'cat-bills')
    await user.selectOptions(within(dialog).getByLabelText('Reminder'), 'off')
    await user.click(within(dialog).getByRole('button', { name: 'Save schedule' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New schedule' })).not.toBeInTheDocument())
    expect(await screen.findByText('Cinema pass')).toBeVisible()
    expect(screen.getByRole('region', { name: 'Recurring payment totals' })).toHaveTextContent('₱549.00')
    expect(financialWrites).toEqual([])
  })
})
