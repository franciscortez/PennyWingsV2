import { expect, test } from '@playwright/test'

import { setupAuthenticatedMocks } from './helpers/authMock'
import { pickSource } from './helpers/paymentPicker'

test('protects a direct link and restores the recurring page after sign-in', async ({ page }) => {
  await page.goto('/recurring')
  await expect(page).toHaveURL(/\/login$/)
  await setupAuthenticatedMocks(page)
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/recurring$/)
  await expect(page).toHaveTitle('Recurring payments — PennyWings')
  await expect(page.getByRole('heading', { name: 'No schedules yet' })).toBeVisible()
})

test('validates a monthly schedule, previews month-end dates and selects only owned sources', async ({ page }) => {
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
  const preview = form.getByRole('list', { name: 'Monthly preview' })
  await expect(preview.getByRole('listitem')).toHaveText(['Jan 31, 2028', 'Feb 29, 2028', 'Mar 31, 2028'])
  await expect(form.getByLabel('Reminder')).toHaveValue('3')
  await form.getByLabel('Reminder').selectOption('off')
  await pickSource(page, form, 'Payment source', 'E-Wallet', 'Travel fund')
  await expect(form.getByRole('button', { name: /Payment source.*Travel fund/ })).toBeFocused()
  await form.getByRole('button', { name: 'Remove source' }).click()
  await expect(form.getByRole('button', { name: /Payment source.*Not selected/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(form).toBeHidden()
  await expect(opener).toBeFocused()
})

test('creates a ₱549 monthly schedule, persists across reload, and leaves financial data unchanged', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  const schedules: Array<Record<string, unknown>> = []
  const occurrences: Array<Record<string, unknown>> = []
  const financialMutations: string[] = []

  await page.route('**/rest/v1/rpc/create_recurring_schedule_checked*', async route => {
    const body = route.request().postDataJSON() as Record<string, unknown>
    schedules.push({
      id: body.p_id,
      user_id: 'test-user-id',
      name: body.p_name,
      amount: body.p_amount,
      category_id: body.p_category_id,
      start_date: body.p_start_date,
      card_id: body.p_card_id ?? null,
      wallet_id: body.p_wallet_id ?? null,
      note: body.p_note ?? null,
      reminder_days: body.p_reminder_days ?? null,
    })
    occurrences.push(
      {
        id: 'occ-1',
        user_id: 'test-user-id',
        schedule_id: body.p_id,
        sequence_no: 1,
        due_date: body.p_start_date,
        amount: body.p_amount,
        note: null,
      },
    )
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
  await form.getByLabel('Notes (optional)').fill('Monthly plan')
  await form.getByRole('button', { name: 'Save schedule' }).click()

  await expect(form).toBeHidden()
  await expect(page.getByText('Cinema pass')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Recurring payment totals' })).toContainText('₱549.00')

  await page.reload()
  await expect(page.getByText('Cinema pass')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Recurring payment totals' })).toContainText('₱549.00')

  await page.getByRole('button', { name: 'History for Cinema pass' }).click()
  const history = page.getByRole('dialog', { name: 'Cinema pass' })
  await expect(history).toBeVisible()
  await expect(history).toContainText('Monthly plan')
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
      {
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
      },
      {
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
      },
    ],
  }))
  await page.route('**/rest/v1/recurring_occurrences*', route => route.fulfill({
    json: [
      { id: 'occ-1', user_id: 'test-user-id', schedule_id: 'sched-cinema', sequence_no: 1, due_date: '2026-10-01', amount: 549, note: null },
      { id: 'occ-2', user_id: 'test-user-id', schedule_id: 'sched-cinema', sequence_no: 2, due_date: '2026-11-01', amount: 549, note: null },
      { id: 'occ-3', user_id: 'test-user-id', schedule_id: 'sched-cinema', sequence_no: 3, due_date: '2026-12-01', amount: 549, note: null },
      { id: 'occ-4', user_id: 'test-user-id', schedule_id: 'sched-cinema', sequence_no: 4, due_date: '2027-01-01', amount: 549, note: null },
      { id: 'occ-5', user_id: 'test-user-id', schedule_id: 'sched-cinema', sequence_no: 5, due_date: '2027-02-01', amount: 549, note: null },
      { id: 'occ-6', user_id: 'test-user-id', schedule_id: 'sched-cloud', sequence_no: 1, due_date: '2027-01-20', amount: 149, note: null },
      { id: 'occ-7', user_id: 'test-user-id', schedule_id: 'sched-cloud', sequence_no: 2, due_date: '2027-02-20', amount: 149, note: null },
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

  await page.getByRole('button', { name: 'History for Cinema pass' }).click()
  const history = page.getByRole('dialog', { name: 'Cinema pass' })
  await expect(history).toContainText('Oct 1, 2026')
  await expect(history).toContainText('Feb 1, 2027')
  await history.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(history).toBeHidden()

  const offlinePage = await context.newPage()
  await setupAuthenticatedMocks(offlinePage)
  await offlinePage.goto('/more')
  await expect(offlinePage.getByRole('heading', { name: 'More', exact: true })).toBeVisible()
  await offlinePage.evaluate(async () => {
    const modulePath = '/src/app/router/routePrefetch.ts'
    const { pageImporters } = await import(modulePath)
    await pageImporters.recurring()
  })
  await offlinePage.route('**/rest/v1/**', route => route.abort('internetdisconnected'))
  await context.setOffline(true)
  await offlinePage.locator('.more-page').getByRole('link', { name: 'Recurring payments', exact: true }).click()
  await expect(offlinePage.getByRole('heading', { name: 'Reconnect to load this page' })).toBeVisible()
  await context.setOffline(false)
  await offlinePage.close()
})
