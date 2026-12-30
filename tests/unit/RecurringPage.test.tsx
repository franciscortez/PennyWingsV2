import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ConnectionFeedbackProvider } from '@/shared/ui/ConnectionFeedbackProvider'
import Recurring from '@/pages/recurring/Recurring'
import { occurrenceRow, paymentRow, planRow } from '../helpers/recurringRows'
import { server } from '../mocks/server'

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'owner-1', email: 'owner@example.com' } }),
}))

vi.mock('@/shared/hooks/useFinancialDate', () => ({
  useFinancialDate: () => '2027-01-15',
}))

vi.mock('@/shared/lib/alert', () => ({
  alerts: {
    confirm: vi.fn(async () => true),
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}))

function renderRecurring(path = '/recurring') {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0 },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={client}>
      <ConnectionFeedbackProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/recurring" element={<Recurring />} />
            <Route path="/notifications" element={<h1>Inbox</h1>} />
          </Routes>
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
    http.get('*/rest/v1/debts', () => HttpResponse.json([])),
    http.get('*/rest/v1/recurring_payments', () => HttpResponse.json([])),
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
          planRow({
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
          }),
          planRow({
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
          }),
        ]),
      ),
      http.get('*/rest/v1/recurring_occurrences', () =>
        HttpResponse.json([
          occurrenceRow({ id: 'occ-1', user_id: 'owner-1', schedule_id: 'sched-streaming', sequence_no: 1, due_date: '2026-11-01', amount: 549 }),
          occurrenceRow({ id: 'occ-2', user_id: 'owner-1', schedule_id: 'sched-streaming', sequence_no: 2, due_date: '2026-12-01', amount: 549 }),
          occurrenceRow({ id: 'occ-3', user_id: 'owner-1', schedule_id: 'sched-streaming', sequence_no: 3, due_date: '2027-01-01', amount: 549 }),
          occurrenceRow({ id: 'occ-4', user_id: 'owner-1', schedule_id: 'sched-streaming', sequence_no: 4, due_date: '2027-02-01', amount: 549 }),
          occurrenceRow({ id: 'occ-5', user_id: 'owner-1', schedule_id: 'sched-fiber', sequence_no: 1, due_date: '2027-01-20', amount: 1699 }),
          occurrenceRow({ id: 'occ-6', user_id: 'owner-1', schedule_id: 'sched-fiber', sequence_no: 2, due_date: '2027-02-20', amount: 1699 }),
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

    await user.click(screen.getByRole('button', { name: 'Details for Cinema pass' }))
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
        schedules.push(planRow({
          id: String(body.p_id),
          user_id: 'owner-1',
          name: String(body.p_name),
          amount: Number(body.p_amount),
          category_id: String(body.p_category_id),
          start_date: String(body.p_start_date),
          reminder_days: null,
        }))
        occurrences.push(occurrenceRow({ id: 'occ-created-1', schedule_id: String(body.p_id), due_date: String(body.p_start_date) }))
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

  function mockPlan(plan: Parameters<typeof planRow>[0], occurrences: ReturnType<typeof occurrenceRow>[], payments: ReturnType<typeof paymentRow>[] = []) {
    const state = { plan: planRow(plan), occurrences, payments }
    server.use(
      http.post('*/rest/v1/rpc/sync_recurring_occurrences_checked', () => new HttpResponse(null, { status: 204 })),
      http.get('*/rest/v1/recurring_schedules', () => HttpResponse.json([state.plan])),
      http.get('*/rest/v1/recurring_occurrences', () => HttpResponse.json(state.occurrences)),
      http.get('*/rest/v1/recurring_payments', () => HttpResponse.json(state.payments)),
    )
    return state
  }

  it('records a due payment once from a notification link and returns to the inbox', async () => {
    const state = mockPlan({ id: 'plan', category_id: 'cat-bills', card_id: 'card-1' }, [
      occurrenceRow({ id: 'due', schedule_id: 'plan', due_date: '2027-01-15' }),
    ])
    const requests: Record<string, unknown>[] = []
    server.use(http.post('*/rest/v1/rpc/record_recurring_expense_checked', async ({ request }) => {
      const body = await request.json() as Record<string, unknown>
      requests.push(body)
      state.occurrences = [{ ...state.occurrences[0], status: 'paid', paid_amount: 549 }]
      return HttpResponse.json({ id: body.p_request_id, ledger_id: 'tx', amount: 549, status: 'completed' })
    }))
    const user = userEvent.setup()
    renderRecurring('/recurring?payment=due&from=notifications')

    const dialog = await screen.findByRole('dialog', { name: 'Record payment' })
    expect(within(dialog).getByLabelText('Amount paid (PHP)')).toHaveValue('549')
    expect(within(dialog).getByLabelText('Date paid')).toHaveValue('2027-01-15')
    expect(await within(dialog).findByRole('button', { name: /Payment source.*BDO Debit/ })).toBeVisible()
    await waitFor(() => expect(within(dialog).getByLabelText('Expense category')).toHaveValue('cat-bills'))
    await user.dblClick(within(dialog).getByRole('button', { name: 'Record ₱549.00' }))

    expect(await screen.findByRole('heading', { name: 'Inbox' })).toBeVisible()
    expect(requests).toHaveLength(1)
    expect(requests[0]).toMatchObject({ p_occurrence_id: 'due', p_amount: 549, p_payment_date: '2027-01-15', p_category_id: 'cat-bills', p_card_id: 'card-1' })
  })

  it('explains a notification link whose payment was already recorded', async () => {
    mockPlan({ id: 'plan' }, [occurrenceRow({ id: 'due', schedule_id: 'plan', due_date: '2027-01-15', status: 'paid', paid_amount: 549 })])
    const user = userEvent.setup()
    renderRecurring('/recurring?payment=due&from=notifications')
    const dialog = await screen.findByRole('dialog', { name: 'Already paid' })
    await user.click(within(dialog).getByRole('button', { name: 'Back to notifications' }))
    expect(await screen.findByRole('heading', { name: 'Inbox' })).toBeVisible()
  })

  it('blocks a repayment above the installment and shows the debt separately', async () => {
    mockPlan({
      id: 'loan', name: 'Phone plan', category_id: null, debt_id: 'debt-1', amount: 1000, wallet_id: 'wallet-1',
      debt: { provider_name: 'Atome', outstanding_amount: 5000, status: 'outstanding' },
    }, [occurrenceRow({ id: 'due', schedule_id: 'loan', due_date: '2027-01-10', amount: 1000, paid_amount: 400 })])
    const user = userEvent.setup()
    renderRecurring()
    await user.click(await screen.findByRole('button', { name: 'Record repayment for Phone plan, due Jan 10, 2027' }))
    const dialog = await screen.findByRole('dialog', { name: 'Record repayment' })
    expect(dialog).toHaveTextContent('Installment left₱600.00')
    expect(dialog).toHaveTextContent('Debt left₱5,000.00')
    const amount = within(dialog).getByLabelText('Amount paid (PHP)')
    await user.clear(amount)
    await user.type(amount, '600.01')
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Only ₱600.00 is left on this installment')
  })

  it('keeps the form and the reason when a payment is rejected', async () => {
    mockPlan({ id: 'plan', category_id: 'cat-bills', card_id: 'card-1' }, [occurrenceRow({ id: 'due', schedule_id: 'plan', due_date: '2027-01-15' })])
    server.use(http.post('*/rest/v1/rpc/record_recurring_expense_checked', () =>
      HttpResponse.json({ code: 'P0001', message: 'Insufficient balance.' }, { status: 400 })))
    const user = userEvent.setup()
    renderRecurring('/recurring?payment=due')
    const dialog = await screen.findByRole('dialog', { name: 'Record payment' })
    await within(dialog).findByRole('button', { name: /BDO Debit/ })
    await waitFor(() => expect(within(dialog).getByLabelText('Expense category')).toHaveValue('cat-bills'))
    await user.click(within(dialog).getByRole('button', { name: 'Record ₱549.00' }))
    expect(await within(dialog).findByText('Insufficient balance.')).toBeVisible()
    expect(within(dialog).getByRole('button', { name: 'Record ₱549.00' })).toBeEnabled()
  })

  it('links an existing expense only after it is chosen', async () => {
    mockPlan({ id: 'plan' }, [occurrenceRow({ id: 'due', schedule_id: 'plan', due_date: '2027-01-15' })])
    const links: Record<string, unknown>[] = []
    server.use(
      http.post('*/rest/v1/rpc/list_recurring_candidates_checked', () => HttpResponse.json([{
        ledger_id: 'tx-9', description: 'Cinema pass January', payment_date: '2027-01-14', amount: 599, available_amount: 599,
        source_name: 'GCash', category_name: 'Bills', matches_source: false, matches_category: true, matches_name: true,
      }])),
      http.post('*/rest/v1/rpc/link_recurring_payment_checked', async ({ request }) => {
        links.push(await request.json() as Record<string, unknown>)
        return HttpResponse.json({ status: 'completed' })
      }),
    )
    const user = userEvent.setup()
    renderRecurring()
    await user.click(await screen.findByRole('button', { name: 'Details for Cinema pass' }))
    await user.click(screen.getByText('More options'))
    await user.click(screen.getByRole('button', { name: 'Link an existing expense' }))
    const dialog = await screen.findByRole('dialog', { name: 'Link an existing expense' })
    expect(within(dialog).getByRole('button', { name: 'Link expense' })).toBeDisabled()
    await user.click(await within(dialog).findByRole('radio', { name: /Cinema pass January/ }))
    expect(dialog).toHaveTextContent('even though ₱599.00 differs from the planned ₱549.00')
    await user.click(within(dialog).getByRole('button', { name: 'Link expense' }))
    expect(await screen.findByRole('dialog', { name: 'Cinema pass' })).toBeVisible()
    expect(links).toEqual([{ p_request_id: expect.any(String), p_occurrence_id: 'due', p_ledger_id: 'tx-9' }])
  })

  it('edits this and future payments with the version it opened, keeping the category', async () => {
    mockPlan({ id: 'plan', category_id: 'cat-bills', version: 7, interval_unit: 'week', interval_count: 5 }, [
      occurrenceRow({ id: 'one', schedule_id: 'plan', sequence_no: 1, due_date: '2027-01-08', status: 'paid', paid_amount: 549 }),
      occurrenceRow({ id: 'two', schedule_id: 'plan', sequence_no: 2, due_date: '2027-02-20', scheduled_date: '2027-02-12', is_overridden: true, amount: 700 }),
    ], [paymentRow({ id: 'paid', schedule_id: 'plan', occurrence_id: 'one' })])
    const edits: Record<string, unknown>[] = []
    server.use(http.post('*/rest/v1/rpc/update_recurring_schedule_checked', async ({ request }) => {
      edits.push(await request.json() as Record<string, unknown>)
      return new HttpResponse(null, { status: 204 })
    }))
    const user = userEvent.setup()
    renderRecurring()
    await user.click(await screen.findByRole('button', { name: 'Details for Cinema pass' }))
    await user.click(screen.getByText('More options'))
    await user.click(screen.getByRole('button', { name: 'Change this and future payments' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit this and future payments' })
    expect(within(dialog).getByLabelText('Due date of this payment')).toHaveValue('2027-02-12')
    expect(within(dialog).getByLabelText('Repeat every')).toHaveValue('5')
    const amount = within(dialog).getByLabelText('Amount (PHP)')
    await user.clear(amount)
    await user.type(amount, '599')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(edits).toHaveLength(1))
    expect(edits[0]).toMatchObject({
      p_id: 'plan', p_version: 7, p_from_sequence: 2, p_due_date: '2027-02-12', p_amount: 599,
      p_category_id: 'cat-bills', p_interval_unit: 'week', p_interval_count: 5, p_reminder_days: 3,
    })
  })

  it('shows reversed history, paused and unfinished debt plans without calling them due', async () => {
    mockPlan({
      id: 'loan', name: 'Phone plan', status: 'completed', category_id: null, debt_id: 'debt-1', installment_count: 1,
      debt: { provider_name: 'Atome', outstanding_amount: 300, status: 'outstanding' },
    }, [occurrenceRow({ id: 'one', schedule_id: 'loan', due_date: '2027-01-01', status: 'paid', paid_amount: 549 })], [
      paymentRow({ id: 'a', schedule_id: 'loan', occurrence_id: 'one', status: 'reversed', reversed_at: '2027-01-02T00:00:00Z' }),
      paymentRow({ id: 'b', schedule_id: 'loan', occurrence_id: 'one' }),
    ])
    const user = userEvent.setup()
    renderRecurring()
    const review = await screen.findByRole('region', { name: 'Schedules to review' })
    expect(review).toHaveTextContent('Finished with debt remaining')
    expect(within(review).queryByRole('button', { name: /^Record/ })).not.toBeInTheDocument()
    await user.click(within(review).getByRole('button', { name: 'Details for Phone plan' }))
    const history = within(screen.getByRole('dialog')).getByRole('list', { name: 'Recorded payments' })
    expect(within(history).getAllByRole('listitem')).toHaveLength(2)
    expect(history).toHaveTextContent('Reversed')
  })
})
