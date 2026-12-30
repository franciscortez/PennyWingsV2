import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import {
  changeRecurring,
  createRecurringSchedule,
  fetchPaymentCandidates,
  fetchRecurringSchedules,
  recordRecurringPayment,
  updateRecurringSchedule,
} from '@/features/recurring/api/recurring.service'
import type { RecurringDraft } from '@/features/recurring/model'
import { occurrenceRow, paymentRow, planRow } from '../helpers/recurringRows'
import { server } from '../mocks/server'

const draft: RecurringDraft = {
  id: 'e53c68a7-485c-49b2-86c4-d4ccea8575d1',
  name: 'Netflix',
  amount: 549,
  categoryId: 'media',
  startDate: '2027-01-31',
  cardId: null,
  walletId: null,
  note: null,
  reminderDays: null,
  debtId: null,
  intervalUnit: 'month',
  intervalCount: 1,
  endDate: null,
  installmentCount: null,
}

describe('recurring payment service', () => {
  it('sends a single schedule request with the original identity and reminders off', async () => {
    const requests: unknown[] = []
    server.use(http.post('*/rest/v1/rpc/create_recurring_schedule_checked', async ({ request }) => {
      requests.push(await request.json())
      return HttpResponse.json(draft.id)
    }))

    await expect(createRecurringSchedule(draft)).resolves.toBe(draft.id)
    expect(requests).toEqual([{
      p_id: draft.id,
      p_name: 'Netflix',
      p_amount: 549,
      p_category_id: 'media',
      p_start_date: '2027-01-31',
      p_card_id: null,
      p_wallet_id: null,
      p_note: null,
      p_reminder_days: null,
      p_interval_unit: 'month',
      p_interval_count: 1,
      p_end_date: null,
      p_installment_count: null,
      p_debt_id: null,
    }])
  })

  it('synchronizes before reading every page for the signed-in owner', async () => {
    const ownerFilters: (string | null)[] = []
    let synced = false
    const rows = Array.from({ length: 1003 }, (_, i) => occurrenceRow({
      id: String(i + 1).padStart(4, '0'), schedule_id: draft.id, sequence_no: i + 1, due_date: '2027-01-31',
    }))
    server.use(
      http.post('*/rest/v1/rpc/sync_recurring_occurrences_checked', () => {
        synced = true
        return new HttpResponse(null, { status: 204 })
      }),
      http.get('*/rest/v1/recurring_schedules', ({ request }) => {
        if (!synced) return new HttpResponse(null, { status: 409 })
        ownerFilters.push(new URL(request.url).searchParams.get('user_id'))
        return HttpResponse.json([planRow({ id: draft.id, name: draft.name, category_id: 'media', start_date: draft.startDate, reminder_days: null })])
      }),
      http.get('*/rest/v1/recurring_payments', () => HttpResponse.json([])),
      http.get('*/rest/v1/recurring_occurrences', ({ request }) => {
        if (!synced) return new HttpResponse(null, { status: 409 })
        const params = new URL(request.url).searchParams
        ownerFilters.push(params.get('user_id'))
        const cursor = params.get('id')?.slice(3) ?? ''
        const limit = Math.min(Number(params.get('limit') ?? 1000), 1000)
        return HttpResponse.json(rows.filter(row => row.id > cursor).slice(0, limit))
      }),
    )

    const plans = await fetchRecurringSchedules('person')
    expect(ownerFilters.every(value => value === 'eq.person')).toBe(true)
    expect(plans).toHaveLength(1)
    expect(plans[0]).toMatchObject(draft)
    expect(plans[0].occurrences).toHaveLength(1003)
    expect(plans[0].occurrences[1002]).toEqual({
      id: '1003', scheduleId: draft.id, sequence: 1003, dueDate: draft.startDate, scheduledDate: draft.startDate,
      amount: 549, paidAmount: 0, note: null, status: 'open', isOverridden: false, skipReason: null, reopenedCount: 0,
    })
  })

  it('does not show an empty schedule list when catch-up fails', async () => {
    server.use(http.post('*/rest/v1/rpc/sync_recurring_occurrences_checked', () =>
      HttpResponse.json({ message: 'Not authorized', code: '42501' }, { status: 403 })))
    await expect(fetchRecurringSchedules('person')).rejects.toThrow()
  })

  it('retries once when a newly visible schedule has no occurrences in the first snapshot', async () => {
    let reads = 0
    server.use(
      http.post('*/rest/v1/rpc/sync_recurring_occurrences_checked', () => new HttpResponse(null, { status: 204 })),
      http.get('*/rest/v1/recurring_schedules', () => HttpResponse.json([planRow({ id: draft.id })])),
      http.get('*/rest/v1/recurring_payments', () => HttpResponse.json([])),
      http.get('*/rest/v1/recurring_occurrences', () => {
        reads += 1
        if (reads === 1) return HttpResponse.json([])
        return HttpResponse.json([occurrenceRow({ id: '0001', schedule_id: draft.id, due_date: draft.startDate })])
      }),
    )

    const plans = await fetchRecurringSchedules('person')
    expect(reads).toBe(2)
    expect(plans[0].occurrences).toHaveLength(1)
  })

  it('maps debt terms, payment history and a pause that left no payments', async () => {
    server.use(
      http.post('*/rest/v1/rpc/sync_recurring_occurrences_checked', () => new HttpResponse(null, { status: 204 })),
      http.get('*/rest/v1/recurring_schedules', () => HttpResponse.json([
        planRow({
          id: 'loan', category_id: null, debt_id: 'debt-1', installment_count: 6, version: 3,
          debt: { provider_name: 'Atome', outstanding_amount: 1200, status: 'outstanding' },
        }),
        planRow({ id: 'paused', status: 'paused', paused_on: '2026-12-30' }),
      ])),
      http.get('*/rest/v1/recurring_occurrences', () => HttpResponse.json([
        occurrenceRow({ id: 'one', schedule_id: 'loan', due_date: '2027-01-01', paid_amount: 200 }),
      ])),
      http.get('*/rest/v1/recurring_payments', () => HttpResponse.json([
        paymentRow({ id: 'a', schedule_id: 'loan', occurrence_id: 'one', amount: 300, applied_amount: 200, origin: 'linked', debt_payment_id: 'repay' }),
      ])),
    )
    const [loan, paused] = await fetchRecurringSchedules('person')
    expect(loan).toMatchObject({
      debtId: 'debt-1', categoryId: null, installmentCount: 6, version: 3,
      debt: { providerName: 'Atome', outstandingAmount: 1200, status: 'outstanding' },
      occurrences: [{ paidAmount: 200 }],
      payments: [{ origin: 'linked', amount: 300, appliedAmount: 200, debtPaymentId: 'repay' }],
    })
    expect(paused).toMatchObject({ status: 'paused', pausedOn: '2026-12-30', occurrences: [] })
  })

  it('routes expenses and repayments to their own atomic command and requires confirmation', async () => {
    const calls: [string, Record<string, unknown>][] = []
    let confirm = true
    server.use(http.post('*/rest/v1/rpc/:name', async ({ params, request }) => {
      const body = await request.json() as Record<string, unknown>
      calls.push([String(params.name), body])
      return HttpResponse.json(confirm ? { id: body.p_request_id, amount: body.p_amount, status: 'completed' } : null)
    }))
    const payment = {
      requestId: 'request', occurrenceId: 'one', amount: 549, paymentDate: '2027-01-01',
      categoryId: 'media', cardId: 'card', walletId: null, note: null,
    }
    await recordRecurringPayment(payment)
    await recordRecurringPayment({ ...payment, categoryId: null })
    expect(calls.map(([name]) => name)).toEqual(['record_recurring_expense_checked', 'record_recurring_repayment_checked'])
    expect(calls[0][1]).toEqual({
      p_request_id: 'request', p_occurrence_id: 'one', p_amount: 549, p_payment_date: '2027-01-01',
      p_category_id: 'media', p_card_id: 'card',
    })
    expect(calls[1][1]).not.toHaveProperty('p_category_id')
    confirm = false
    await expect(recordRecurringPayment(payment)).rejects.toThrow(/not confirmed/i)
  })

  it('sends the version and starting payment with every future edit and lifecycle change', async () => {
    const calls: [string, Record<string, unknown>][] = []
    server.use(http.post('*/rest/v1/rpc/:name', async ({ params, request }) => {
      calls.push([String(params.name), await request.json() as Record<string, unknown>])
      return new HttpResponse(null, { status: 204 })
    }))
    await updateRecurringSchedule({ draft: { ...draft, intervalUnit: 'week', intervalCount: 2 }, version: 4, fromSequence: 7 })
    await changeRecurring({ action: 'skip', id: 'one', version: 5 })
    await changeRecurring({ action: 'pause', id: 'plan', version: 6 })
    await changeRecurring({ action: 'resume', id: 'plan', version: 7, restartDate: null })
    await changeRecurring({ action: 'resume', id: 'plan', version: 7, restartDate: '2027-03-01' })
    await changeRecurring({ action: 'cancel', id: 'plan', version: 8 })
    await changeRecurring({ action: 'unlink', id: 'payment' })
    expect(calls[0][1]).toMatchObject({ p_version: 4, p_from_sequence: 7, p_due_date: draft.startDate, p_interval_unit: 'week', p_interval_count: 2 })
    expect(calls.slice(1)).toEqual([
      ['skip_recurring_occurrence_checked', { p_id: 'one', p_version: 5 }],
      ['pause_recurring_schedule_checked', { p_id: 'plan', p_version: 6 }],
      ['resume_recurring_schedule_checked', { p_id: 'plan', p_version: 7 }],
      ['resume_recurring_schedule_checked', { p_id: 'plan', p_version: 7, p_restart_date: '2027-03-01' }],
      ['cancel_recurring_schedule_checked', { p_id: 'plan', p_version: 8 }],
      ['unlink_recurring_payment_checked', { p_id: 'payment' }],
    ])
  })

  it('shows the checked reason when the server rejects a stale change', async () => {
    const message = 'This schedule has changed. Refresh and review it before saving again.'
    server.use(
      http.post('*/rest/v1/rpc/pause_recurring_schedule_checked', () => HttpResponse.json({ code: '23505', message }, { status: 409 })),
      http.post('*/rest/v1/rpc/list_recurring_candidates_checked', () => HttpResponse.json([{
        ledger_id: 'tx', description: '', payment_date: '2027-01-02', amount: 549, available_amount: 549,
        source_name: null, category_name: 'Media', matches_source: false, matches_category: true, matches_name: false,
      }])),
    )
    await expect(changeRecurring({ action: 'pause', id: 'plan', version: 1 })).rejects.toThrow(message)
    await expect(fetchPaymentCandidates('one')).resolves.toMatchObject([{ ledgerId: 'tx', description: 'Untitled payment', matchesCategory: true }])
  })
})
