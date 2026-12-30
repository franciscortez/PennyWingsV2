import { expect, test } from '@playwright/test'

import { setupAuthenticatedMocks } from './helpers/authMock'
import { pickSource } from './helpers/paymentPicker'
import { occurrenceRow, paymentRow, planRow } from '../helpers/recurringRows'

test('protects a direct link and restores the recurring page after sign-in', async ({ page }) => {
  await page.goto('/recurring')
  await expect(page).toHaveURL(/\/login$/)
  await setupAuthenticatedMocks(page)
  await page.goto('/dashboard')
  await expect(page).toHaveURL('/payments?view=recurring')
  await expect(page).toHaveTitle('Payments — PennyWings')
  await expect(page.getByRole('radio', { name: 'Recurring' })).toBeChecked()
  await expect(page.getByRole('heading', { name: 'No schedules yet' })).toBeVisible()
})

test('validates a monthly schedule and selects only owned sources', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  const wallet = { user_id: 'test-user-id', is_active: true, status: 'active', wallet_type: 'gcash', balance: 2 }
  await page.route('**/rest/v1/e_wallets*', route => route.fulfill({ json: [
    { ...wallet, id: 'personal', wallet_name: 'Travel fund' },
    { ...wallet, id: 'hidden', wallet_name: 'Hidden fund', is_hidden: true },
    { ...wallet, id: 'shared', wallet_name: 'Shared fund', user_id: 'another-user' },
    { ...wallet, id: 'lent', wallet_name: 'Lent fund', wallet_type: 'lent' },
    { ...wallet, id: 'archived', wallet_name: 'Old fund', status: 'archived' },
  ] }))
  await page.goto('/recurring')
  const opener = page.getByRole('button', { name: 'New schedule' })
  await expect(opener).toBeVisible()
  await opener.press('Enter')
  const form = page.getByRole('dialog', { name: 'New schedule' })
  await expect(form).toBeVisible()
  await form.getByRole('button', { name: 'Save schedule' }).click()
  await expect(form.getByLabel('Name', { exact: true })).toBeFocused()
  await form.getByLabel('Name', { exact: true }).fill('Cinema pass')
  await form.getByLabel('Amount (PHP)').fill('549.004')
  await form.getByRole('button', { name: 'Save schedule' }).click()
  await expect(form.getByLabel('Amount (PHP)')).toBeFocused()
  await expect(form.getByText(/up to two decimal places/)).toBeVisible()
  await form.getByLabel('Amount (PHP)').fill('549')
  await expect(form.getByRole('option', { name: 'Salary' })).toHaveCount(0)
  await form.getByLabel('Expense category').selectOption({ label: 'Groceries' })
  await form.getByLabel('First due date').fill('2028-01-31')
  await expect(form.getByLabel('First due date')).toHaveValue('2028-01-31')
  await expect(form.getByText('Next due dates')).toHaveCount(0)
  await expect(form.getByLabel('Reminder')).toHaveValue('3')
  await form.getByLabel('Reminder').selectOption('off')
  await pickSource(page, form, 'Payment source', 'E-Wallet', 'Travel fund')
  await expect(form.getByRole('button', { name: /Payment source.*Travel fund/ })).toBeFocused()
  await expect(form.getByText(/Travel fund is ₱547.00 short/)).toBeVisible()
  await form.getByRole('button', { name: 'Remove source' }).click()
  await expect(form.getByText(/Travel fund is ₱547.00 short/)).toHaveCount(0)
  await expect(form.getByRole('button', { name: /Payment source.*Not selected/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(form).toBeHidden()
  await expect(opener).toBeFocused()
})

test('creates a ₱549 monthly schedule, persists across reload, and leaves financial data unchanged', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  await page.clock.setFixedTime(new Date('2027-01-10T04:00:00Z'))
  const schedules: Array<Record<string, unknown>> = []
  const occurrences: Array<Record<string, unknown>> = []
  const financialMutations: string[] = []

  await page.route('**/rest/v1/rpc/create_recurring_schedule_checked*', async route => {
    const body = route.request().postDataJSON() as Record<string, unknown>
    schedules.push(planRow({
      id: String(body.p_id),
      name: String(body.p_name),
      amount: Number(body.p_amount),
      category_id: String(body.p_category_id),
      start_date: String(body.p_start_date),
      end_date: String(body.p_end_date),
      note: body.p_note ? String(body.p_note) : null,
    }))
    occurrences.push(occurrenceRow({ id: 'occ-1', schedule_id: String(body.p_id), due_date: String(body.p_start_date) }))
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body.p_id) })
  })

  await page.route('**/rest/v1/recurring_schedules*', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(schedules) }),
  )
  await page.route('**/rest/v1/recurring_occurrences*', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(occurrences) }),
  )
  await page.route('**/rest/v1/transactions*', async route => {
    if (route.request().method() !== 'GET') financialMutations.push(route.request().url())
    await route.fallback()
  })

  await page.goto('/recurring')
  await page.getByRole('button', { name: 'New schedule' }).click()
  const form = page.getByRole('dialog', { name: 'New schedule' })
  await form.getByLabel('Name', { exact: true }).fill('Cinema pass')
  await form.getByLabel('Amount (PHP)').fill('549')
  await form.getByLabel('Expense category').selectOption({ label: 'Groceries' })
  await form.getByRole('button', { name: 'First payment calendar' }).click()
  await form.getByRole('button', { name: 'Jan 10, 2027' }).press('ArrowRight')
  await expect(form.getByRole('button', { name: 'Jan 11, 2027' })).toBeFocused()
  await form.getByRole('button', { name: 'Jan 15, 2027' }).click()
  await expect(form.getByLabel('First due date')).toHaveValue('2027-01-15')
  await form.getByLabel('Ends', { exact: true }).selectOption('date')
  await form.getByRole('button', { name: 'End date calendar' }).click()
  await expect(form.getByRole('button', { name: 'Jan 14, 2027' })).toBeDisabled()
  await form.getByRole('button', { name: 'Next month' }).click()
  await form.getByRole('button', { name: 'Feb 15, 2027' }).click()
  await form.getByLabel('Notes (optional)').fill('Monthly plan')
  await form.getByRole('button', { name: 'Save schedule' }).click()

  await expect(form).toBeHidden()
  await expect(page.getByText('Cinema pass')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Recurring payment totals' })).toContainText('₱549.00')

  await page.reload()
  await expect(page.getByText('Cinema pass')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Recurring payment totals' })).toContainText('₱549.00')

  await page.getByRole('button', { name: 'Details for Cinema pass' }).click()
  const history = page.getByRole('dialog', { name: 'Cinema pass' })
  await expect(history).toBeVisible()
  await expect(history).toContainText('Monthly plan')
  await expect(history).toContainText('Jan 15, 2027')
  await expect(history).toContainText('Feb 15, 2027')
  await expect(history).toContainText('No payments recorded yet')
  await history.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(history).toBeHidden()
  expect(financialMutations).toEqual([])
})

test('groups prolonged-absence overdue dates separately from upcoming totals and supports error retry and offline states', async ({ page, context }) => {
  await page.clock.install({ time: new Date('2027-01-15T04:00:00Z') })

  await setupAuthenticatedMocks(page)
  let failSync = true
  await page.route('**/rest/v1/rpc/sync_recurring_occurrences_checked*', route => {
    if (failSync) {
      return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Temporary error' }) })
    }
    return route.fulfill({ status: 204 })
  })
  await page.route('**/rest/v1/recurring_schedules*', route => route.fulfill({
    json: [
      planRow({
        id: 'sched-cinema',
        user_id: 'test-user-id',
        name: 'Cinema pass',
        amount: 549,
        category_id: 'cat-2',
        start_date: '2026-10-01',
        card_id: 'card-1',
        wallet_id: null,
        note: 'Auto-renew subscription',
        reminder_days: 3,
      }),
      planRow({
        id: 'sched-cloud',
        user_id: 'test-user-id',
        name: 'Cloud backup',
        amount: 149,
        category_id: 'cat-2',
        start_date: '2027-01-20',
        card_id: null,
        wallet_id: 'wallet-1',
        note: null,
        reminder_days: null,
      }),
    ],
  }))
  await page.route('**/rest/v1/recurring_occurrences*', route => route.fulfill({
    json: [
      occurrenceRow({ id: 'occ-1', user_id: 'test-user-id', schedule_id: 'sched-cinema', sequence_no: 1, due_date: '2026-10-01', amount: 549 }),
      occurrenceRow({ id: 'occ-2', user_id: 'test-user-id', schedule_id: 'sched-cinema', sequence_no: 2, due_date: '2026-11-01', amount: 549 }),
      occurrenceRow({ id: 'occ-3', user_id: 'test-user-id', schedule_id: 'sched-cinema', sequence_no: 3, due_date: '2026-12-01', amount: 549 }),
      occurrenceRow({ id: 'occ-4', user_id: 'test-user-id', schedule_id: 'sched-cinema', sequence_no: 4, due_date: '2027-01-01', amount: 549 }),
      occurrenceRow({ id: 'occ-5', user_id: 'test-user-id', schedule_id: 'sched-cinema', sequence_no: 5, due_date: '2027-02-01', amount: 549 }),
      occurrenceRow({ id: 'occ-6', user_id: 'test-user-id', schedule_id: 'sched-cloud', sequence_no: 1, due_date: '2027-01-20', amount: 149 }),
      occurrenceRow({ id: 'occ-7', user_id: 'test-user-id', schedule_id: 'sched-cloud', sequence_no: 2, due_date: '2027-02-20', amount: 149 }),
    ],
  }))

  await page.goto('/recurring')
  const errorAlert = page.getByRole('alert').filter({ hasText: 'Recurring payments are unavailable' })
  await expect(errorAlert).toBeVisible()
  failSync = false
  await errorAlert.getByRole('button', { name: 'Retry' }).click()

  const totals = page.getByRole('region', { name: 'Recurring payment totals' })
  await expect(totals).toContainText('₱2,196.00')
  await expect(totals).toContainText('4 overdue payments')
  await expect(totals).toContainText('₱847.00')
  await expect(totals).toContainText('3 upcoming payments')

  const overdueSection = page.getByRole('region', { name: 'Overdue schedules' })
  await expect(overdueSection).toContainText('Cinema pass')
  await expect(overdueSection).toContainText('Oct 1, 2026')
  await expect(overdueSection).toContainText('4 overdue dates')

  const upcomingSection = page.getByRole('region', { name: 'Upcoming schedules' })
  await expect(upcomingSection).toContainText('Cloud backup')
  await expect(upcomingSection).toContainText('Jan 20, 2027')
  await expect(upcomingSection).toContainText('Reminder off')

  await page.getByRole('button', { name: 'Details for Cinema pass' }).click()
  const history = page.getByRole('dialog', { name: 'Cinema pass' })
  await expect(history).toContainText('Oct 1, 2026')
  await expect(history).toContainText('Feb 1, 2027')
  await history.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(history).toBeHidden()

  const offlinePage = await context.newPage()
  await setupAuthenticatedMocks(offlinePage)
  await offlinePage.route('**/rest/v1/rpc/sync_recurring_occurrences_checked*', route => route.abort('internetdisconnected'))
  await offlinePage.goto('/more')
  await expect(offlinePage.getByRole('heading', { name: 'More', exact: true })).toBeVisible()
  await offlinePage.evaluate(async () => {
    const modulePath = '/src/app/router/routePrefetch.ts'
    const { pageImporters } = await import(modulePath)
    await pageImporters.payments()
  })
  await offlinePage.route('**/rest/v1/**', route => route.abort('internetdisconnected'))
  await context.setOffline(true)
  await offlinePage.locator('.more-page').getByRole('link', { name: /^Payments/ }).click()
  await offlinePage.getByRole('radio', { name: 'Recurring' }).click()
  await expect(offlinePage.getByRole('heading', { name: 'Reconnect to load this page' })).toBeVisible()
  await context.setOffline(false)
  await offlinePage.close()
})

test('records a payment, updates the plan and keeps lifecycle actions behind a confirmation', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-15T04:00:00Z') })
  await setupAuthenticatedMocks(page)
  const plan = planRow({ id: 'plan', card_id: 'card-1', start_date: '2027-01-15' })
  const rows = [
    occurrenceRow({ id: 'jan', schedule_id: 'plan', due_date: '2027-01-15' }),
    occurrenceRow({ id: 'feb', schedule_id: 'plan', sequence_no: 2, due_date: '2027-02-15' }),
  ]
  const payments: ReturnType<typeof paymentRow>[] = []
  const calls: string[] = []
  await page.route('**/rest/v1/recurring_schedules*', route => route.fulfill({ json: [plan] }))
  await page.route('**/rest/v1/recurring_occurrences*', route => route.fulfill({ json: rows }))
  await page.route('**/rest/v1/recurring_payments*', route => route.fulfill({ json: payments }))
  await page.route('**/rest/v1/rpc/record_recurring_expense_checked*', route => {
    const body = route.request().postDataJSON() as Record<string, unknown>
    calls.push(`record ${body.p_occurrence_id} ${body.p_amount}`)
    Object.assign(rows[0], { status: 'paid', paid_amount: 549 })
    payments.push(paymentRow({ id: String(body.p_request_id), schedule_id: 'plan', occurrence_id: 'jan', payment_date: '2027-01-15' }))
    return route.fulfill({ json: { id: body.p_request_id, ledger_id: 'tx', amount: 549, status: 'completed' } })
  })
  await page.route('**/rest/v1/rpc/pause_recurring_schedule_checked*', route => {
    calls.push(`pause ${(route.request().postDataJSON() as Record<string, unknown>).p_version}`)
    Object.assign(plan, { status: 'paused', paused_on: '2027-01-15', version: 2 })
    return route.fulfill({ status: 204 })
  })

  await page.goto('/recurring')
  await page.getByRole('button', { name: 'Record payment for Cinema pass, due Jan 15, 2027' }).click()
  const form = page.getByRole('dialog', { name: 'Record payment' })
  await expect(form.getByRole('button', { name: /Payment source.*BDO Debit/ })).toBeVisible()
  await form.getByRole('button', { name: 'Record ₱549.00' }).click()
  await expect(form).toBeHidden()
  await expect(page.getByRole('region', { name: 'Upcoming schedules' })).toContainText('Feb 15, 2027')

  await page.getByRole('button', { name: 'Details for Cinema pass' }).click()
  const details = page.getByRole('dialog', { name: 'Cinema pass' })
  await expect(details.getByRole('list', { name: 'Recorded payments' })).toContainText('₱549.00')
  await details.getByRole('button', { name: 'Pause schedule' }).click()
  const confirm = page.getByRole('dialog', { name: 'Pause this schedule?' })
  await confirm.getByRole('button', { name: 'Keep it active' }).click()
  expect(calls).toEqual(['record jan 549'])
  await details.getByRole('button', { name: 'Pause schedule' }).click()
  await confirm.getByRole('button', { name: 'Pause schedule' }).click()
  await expect(details.getByRole('button', { name: 'Resume schedule' })).toBeVisible()
  expect(calls).toEqual(['record jan 549', 'pause 1'])
})

test('plans a debt repayment by number of payments and warns about the uncovered balance', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  await page.goto('/recurring')
  await page.getByRole('button', { name: 'New schedule' }).click()
  const form = page.getByRole('dialog', { name: 'New schedule' })
  await form.getByRole('radio', { name: 'Debt repayment' }).check()
  await form.getByLabel('Debt', { exact: true }).selectOption('debt-1')
  await expect(form.getByLabel('Name', { exact: true })).toHaveValue('Atome')
  await form.getByLabel('Amount (PHP)').fill('400')
  await form.getByLabel('First due date').fill('2027-01-31')
  await form.getByLabel('Repeats').selectOption('fortnightly')
  await form.getByLabel('Ends').selectOption('count')
  await form.getByLabel('Total payments').fill('6')
  await expect(form.getByText(/6 payments, ending Apr 11, 2027.*₱2,400.00 in total/)).toBeVisible()
  await expect(form.getByText('₱100.00 of the debt will be left after this plan.')).toBeVisible()
  const request = page.waitForRequest(/create_recurring_schedule_checked/)
  await page.route('**/rest/v1/rpc/create_recurring_schedule_checked*', route =>
    route.fulfill({ json: (route.request().postDataJSON() as Record<string, unknown>).p_id }))
  await form.getByRole('button', { name: 'Save schedule' }).click()
  expect((await request).postDataJSON()).toMatchObject({
    p_category_id: null, p_debt_id: 'debt-1', p_interval_unit: 'week', p_interval_count: 2, p_installment_count: 6, p_end_date: null,
  })
})
