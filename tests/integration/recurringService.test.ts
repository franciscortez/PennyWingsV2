import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { createRecurringSchedule, fetchRecurringSchedules } from '@/features/recurring/api/recurring.service'
import { server } from '../mocks/server'

const draft = {
  id: 'e53c68a7-485c-49b2-86c4-d4ccea8575d1',
  name: 'Netflix',
  amount: 549,
  categoryId: 'media',
  startDate: '2027-01-31',
  cardId: null,
  walletId: null,
  note: null,
  reminderDays: null,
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
    }])
  })

  it('synchronizes before reading every page for the signed-in owner', async () => {
    const ownerFilters: (string | null)[] = []
    let synced = false
    const rows = Array.from({ length: 1003 }, (_, i) => ({
      id: String(i + 1).padStart(4, '0'),
      schedule_id: draft.id,
      sequence_no: i + 1,
      due_date: '2027-01-31',
      amount: 549,
      note: null,
    }))
    server.use(
      http.post('*/rest/v1/rpc/sync_recurring_occurrences_checked', () => {
        synced = true
        return new HttpResponse(null, { status: 204 })
      }),
      http.get('*/rest/v1/recurring_schedules', ({ request }) => {
        if (!synced) return new HttpResponse(null, { status: 409 })
        ownerFilters.push(new URL(request.url).searchParams.get('user_id'))
        return HttpResponse.json([{
          id: draft.id, name: draft.name, amount: 549, category_id: 'media',
          start_date: draft.startDate, card_id: null, wallet_id: null, note: null, reminder_days: null,
        }])
      }),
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
      id: '1003', scheduleId: draft.id, sequence: 1003, dueDate: draft.startDate, amount: 549, note: null,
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
      http.get('*/rest/v1/recurring_schedules', () => HttpResponse.json([{
        id: draft.id, name: draft.name, amount: 549, category_id: 'media',
        start_date: draft.startDate, card_id: null, wallet_id: null, note: null, reminder_days: null,
      }])),
      http.get('*/rest/v1/recurring_occurrences', () => {
        reads += 1
        if (reads === 1) return HttpResponse.json([])
        return HttpResponse.json([{
          id: '0001', schedule_id: draft.id, sequence_no: 1, due_date: draft.startDate, amount: 549, note: null,
        }])
      }),
    )

    const plans = await fetchRecurringSchedules('person')
    expect(reads).toBe(2)
    expect(plans[0].occurrences).toHaveLength(1)
  })
})
