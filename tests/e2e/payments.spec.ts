import { expect, test, type Page } from '@playwright/test'

import { occurrenceRow, planRow } from '../helpers/recurringRows'
import { setupAuthenticatedMocks } from './helpers/authMock'

async function setupPayments(page: Page) {
  await page.clock.install({ time: new Date('2027-01-15T04:00:00Z') })
  await setupAuthenticatedMocks(page)
  const schedules = [
    planRow({ id: 'cinema', card_id: 'card-1', reminder_days: null }),
    planRow({
      id: 'loan', name: 'Phone installment', debt_id: 'debt-1', amount: 750, category_id: null,
      debt: { provider_name: 'Atome', status: 'outstanding', outstanding_amount: 2500 },
    }),
  ]
  const occurrences = [
    occurrenceRow({ id: 'loan-1', schedule_id: 'loan', due_date: '2027-01-16', amount: 750, paid_amount: 125 }),
    occurrenceRow({ id: 'cinema-1', schedule_id: 'cinema', due_date: '2027-01-15' }),
    occurrenceRow({ id: 'cinema-2', schedule_id: 'cinema', due_date: '2027-02-15', sequence_no: 2 }),
  ]
  await page.route('**/rest/v1/recurring_schedules*', route => route.fulfill({ json: schedules }))
  await page.route('**/rest/v1/recurring_occurrences*', route => route.fulfill({ json: occurrences }))
  return { schedules, occurrences }
}

test('shows a linked installment once, separates debt from recurring totals and posts only on confirmation', async ({ page }) => {
  const { occurrences } = await setupPayments(page)
  const calls: unknown[] = []
  await page.route('**/rest/v1/rpc/record_recurring_expense_checked*', route => {
    const body = route.request().postDataJSON() as Record<string, unknown>
    calls.push(body)
    Object.assign(occurrences[1], { status: 'paid', paid_amount: 549 })
    return route.fulfill({ json: { id: body.p_request_id } })
  })
  await page.goto('/payments')
  const overview = page.getByRole('region', { name: 'Payment overview' })
  const upcoming = page.getByRole('region', { name: 'Next payments' })
  await expect(overview).toContainText('₱2,500.00')
  await expect(overview).toContainText('₱1,723.00')
  await expect(upcoming.getByRole('listitem')).toHaveCount(2)
  await expect(upcoming.getByRole('link').first()).toContainText('Due today')
  const loan = upcoming.getByRole('link', { name: /Record repayment for Phone installment/ })
  await expect(loan).toContainText('₱625.00')
  await loan.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Record repayment' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(loan).toBeFocused()
  await upcoming.getByRole('link', { name: /Record payment for Cinema pass/ }).click()
  const form = page.getByRole('dialog', { name: 'Record payment' })
  await expect(form.getByRole('button', { name: /Payment source.*BDO Debit/ })).toBeVisible()
  expect(calls).toEqual([])
  await form.getByRole('button', { name: 'Record ₱549.00' }).click()
  await expect(page).toHaveURL('/payments')
  await expect(upcoming.getByRole('link').first()).toContainText('Phone installment')
  await expect(upcoming.getByRole('link').last()).toContainText('Feb 15, 2027')
  await expect(overview).toContainText('₱1,174.00')
  await expect(overview).toContainText('₱2,500.00')
  expect(calls).toMatchObject([{ p_occurrence_id: 'cinema-1', p_amount: 549 }])
})

test('returns to each originating action after cancelling a draft or a debt repayment', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  await page.goto('/payments')
  for (const [name, title] of [
    ['Add debt', 'Add New Debt'],
    ['New schedule', 'New schedule'],
    ['Record repayment for Atome', 'Repay Atome'],
  ]) {
    const action = page.getByRole('link', { name: new RegExp(name) })
    await action.press('Enter')
    const dialog = page.getByRole('dialog', { name: title })
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(page).toHaveURL('/payments')
    await expect(action).toBeFocused()
  }
})

test('keeps old links and filters usable and switches views with a single keyboard stop', async ({ page }) => {
  await setupPayments(page)
  await page.goto('/debts?tab=archived&type=bnpl#history')
  await expect(page).toHaveURL('/payments?tab=archived&type=bnpl&view=debts#history')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Payments')
  const group = page.getByRole('radiogroup', { name: 'Payment view' })
  await group.getByRole('radio', { name: 'Debts' }).press('ArrowRight')
  const recurring = group.getByRole('radio', { name: 'Recurring' })
  await expect(recurring).toBeChecked()
  await expect(recurring).toBeFocused()
  await expect(page).toHaveURL('/payments?view=recurring')
  await recurring.press('Home')
  await expect(group.getByRole('radio', { name: 'All' })).toBeChecked()
  await expect(page).toHaveURL('/payments')
  await page.goto('/recurring?payment=cinema-1')
  await expect(page.getByRole('dialog', { name: 'Record payment' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL('/payments?view=recurring')
  await page.reload()
  await expect(recurring).toBeChecked()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('never invents a balance while records are unavailable and can retry to a genuine empty list', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  let failed = true
  await page.route('**/rest/v1/debts*', route => failed
    ? route.fulfill({ status: 403, json: { message: 'Unavailable' } })
    : route.fulfill({ json: [] }))
  await page.goto('/payments')
  await expect(page.getByText('Could not load payments.', { exact: false })).toBeVisible({ timeout: 15000 })
  await expect(page.getByRole('region', { name: 'Payment overview' })).toHaveCount(0)
  failed = false
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('heading', { name: 'No payments due' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Payment overview' })).toContainText('₱0.00')
})

test('keeps existing amounts on a failed refresh and shows when they may be stale', async ({ page }) => {
  await setupPayments(page)
  await page.goto('/payments')
  const summary = page.getByRole('region', { name: 'Payment overview' })
  await expect(summary).toContainText('₱1,723.00')
  await page.route('**/rest/v1/debts*', route => route.fulfill({ status: 403, json: { message: 'Unavailable' } }))
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByText(/Showing your last loaded records/)).toBeVisible({ timeout: 15000 })
  await expect(summary).toContainText('₱2,500.00')
  await expect(summary).toContainText('₱1,723.00')
})

test('keeps the last loaded overview available offline without replacing it with zeroes', async ({ page, context }) => {
  await setupPayments(page)
  await page.goto('/payments')
  const summary = page.getByRole('region', { name: 'Payment overview' })
  await expect(summary).toContainText('₱1,723.00')
  await context.setOffline(true)
  await expect(page.getByText("You're offline", { exact: true })).toBeVisible()
  await expect(summary).toContainText('₱1,723.00')
  await expect(summary).toContainText('₱2,500.00')
  await expect(page.getByRole('region', { name: 'Next payments' }).getByRole('link')).toHaveCount(2)
})

test('keeps long names, dates, amounts and controls readable at narrow widths and double text size', async ({ page }) => {
  const { schedules, occurrences } = await setupPayments(page)
  schedules[0].name = '家族のインターネット契約' + 'LongProviderName'.repeat(5)
  occurrences[1].amount = 12345678.9
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/payments')
  const row = page.getByRole('link', { name: /LongProviderName/ })
  await expect(row).toContainText('₱12,345,678.90')
  await expect(row).toContainText('Jan 15, 2027')
  for (const [width, scale] of [[320, 100], [390, 100], [768, 100], [1280, 100], [320, 200]]) {
    await page.setViewportSize({ width, height: 760 })
    await page.evaluate(value => { document.documentElement.style.fontSize = value + '%' }, scale)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
    const main = page.getByRole('main')
    const controls = main.getByRole('link').or(main.getByRole('radio'))
    await expect(main.getByRole('radio')).toHaveCount(3)
    expect(await controls.evaluateAll(nodes => nodes.every(node => {
      const box = node.getBoundingClientRect()
      return box.height >= 44 && node.scrollWidth <= node.clientWidth + 1
    }))).toBe(true)
  }
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' })
  const selected = page.getByRole('radio', { name: 'All' })
  await selected.focus()
  await expect(selected).toBeChecked()
  await expect(selected).toBeFocused()
  await expect(row).toBeVisible()
})
