import { expect, test, type Page } from '@playwright/test'

import { occurrenceRow, planRow } from '../helpers/recurringRows'
import { setupAuthenticatedMocks } from './helpers/authMock'

async function openInbox(page: Page, count: number, name = 'Bill') {
  await page.clock.install({ time: new Date('2027-01-15T04:00:00Z') })
  await setupAuthenticatedMocks(page)
  const plans = Array.from({ length: count }, (_, i) => planRow({ id: `plan-${i}`, name: `${name} ${i + 1}`, card_id: 'card-1' }))
  const rows = plans.map((plan, i) => occurrenceRow({
    id: String(i).padStart(5, '0'), schedule_id: plan.id, due_date: ['2027-01-10', '2027-01-15', '2027-01-17'][i % 3],
  }))
  const paged = <T extends { id: string }>(items: T[], url: string) => {
    const params = new URL(url).searchParams
    const cursor = params.get('id')?.slice(3) ?? ''
    return [...items].sort((a, b) => a.id < b.id ? -1 : 1).filter(item => item.id > cursor).slice(0, Number(params.get('limit') ?? 1000))
  }
  const states: Record<string, unknown>[] = []
  await page.route('**/rest/v1/debts*', route => route.fulfill({ json: [] }))
  await page.route('**/rest/v1/recurring_schedules*', route => route.fulfill({ json: paged(plans, route.request().url()) }))
  await page.route('**/rest/v1/recurring_occurrences*', route => route.fulfill({ json: paged(rows, route.request().url()) }))
  await page.route('**/rest/v1/reminder_states*', route => route.fulfill({ json: states }))
  await page.route('**/rest/v1/rpc/set_reminder_states_checked*', route => {
    const body = route.request().postDataJSON() as { p_action: string, p_items: { id: string, revision: string }[] }
    for (const item of body.p_items) {
      states.push({
        id: `state-${item.id}`, occurrence_id: item.id, debt_id: null, revision: item.revision, read_at: '2027-01-15',
        dismissed_at: body.p_action === 'dismiss' ? '2027-01-15' : null, snoozed_until: null,
      })
    }
    return route.fulfill({ status: 204 })
  })
  await page.goto('/notifications')
  await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible()
  return { rows }
}

test('opens the exact payment from a reminder and returns to an updated inbox', async ({ page }) => {
  const { rows } = await openInbox(page, 2)
  await expect(page).toHaveTitle('Notifications — PennyWings')
  await page.route('**/rest/v1/rpc/record_recurring_expense_checked*', route => {
    Object.assign(rows[0], { status: 'paid', paid_amount: 549 })
    return route.fulfill({ json: { id: (route.request().postDataJSON() as Record<string, unknown>).p_request_id } })
  })
  await page.getByRole('link', { name: 'Record payment for Bill 1' }).click()
  await expect(page).toHaveURL(/\/recurring\?payment=00000&from=notifications$/)
  const form = page.getByRole('dialog', { name: 'Record payment' })
  await form.getByRole('button', { name: 'Record ₱549.00' }).click()
  await expect(page).toHaveURL(/\/notifications$/)
  await expect(page.getByRole('heading', { name: /Bill 2/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Bill 1/ })).toHaveCount(0)
})

test('dismisses by keyboard, keeps focus in the list and persists after reload', async ({ page }) => {
  await openInbox(page, 2)
  await page.getByRole('button', { name: 'Dismiss Bill 1' }).press('Enter')
  await expect(page.getByRole('heading', { name: /Bill 2/ })).toBeFocused()
  await page.reload()
  await expect(page.getByRole('radio', { name: 'All (1)' })).toBeChecked()
  await page.getByRole('radio', { name: 'Archived (1)' }).click()
  await expect(page.getByRole('button', { name: 'Restore Bill 1' })).toBeVisible()
})

test('repays a standalone debt from its reminder and explains a settled one', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  await page.goto('/notifications')
  await page.getByRole('link', { name: 'Repay debt for Atome' }).click()
  const form = page.getByRole('dialog', { name: 'Repay Atome' })
  await expect(form).toBeVisible()
  await form.getByRole('button', { name: 'Cancel' }).click()
  await expect(page).toHaveURL(/\/notifications$/)
  await page.goto('/debts?pay=missing&from=notifications')
  await expect(page.getByText('This debt no longer needs a payment.')).toBeVisible()
  await page.getByRole('button', { name: 'Back to notifications' }).click()
  await expect(page).toHaveURL(/\/notifications$/)
})

for (const { count, width, text, theme } of [
  { count: 128, width: 320, text: 200, theme: 'dark' },
  { count: 1000, width: 390, text: 100, theme: 'light' },
  { count: 500, width: 1280, text: 200, theme: 'light' },
] as const) {
  test(`fits ${count} reminders at ${width}px and ${text}% text in ${theme}`, async ({ page }) => {
    await page.addInitScript(value => localStorage.setItem('theme', value), theme)
    await page.setViewportSize({ width, height: 800 })
    await openInbox(page, count, 'InternetAndTelevisionSubscription'.repeat(2))
    await page.addStyleTag({ content: `html { font-size: ${text}%; }` })
    await expect(page.getByRole('radio', { name: `All (${count})` })).toBeChecked()
    await expect(page.getByRole('article')).toHaveCount(50)
    await expect(page.getByText(`Showing 50 of ${count.toLocaleString('en-PH')}`)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    const clipped = await page.locator('.notifications-design :is(button, a, h3, p, strong):not(.sr-only)').evaluateAll(items =>
      items.filter(item => item.clientWidth > 0 && item.scrollWidth > item.clientWidth + 1).map(item => item.textContent))
    expect(clipped).toEqual([])
    const small = await page.locator('.notice-row').first().locator('button:visible, a:visible, summary:visible').evaluateAll(items =>
      items.filter(item => item.getBoundingClientRect().height < 44).length)
    expect(small).toBe(0)
  })
}

test('stays readable in forced colors and shows the exact unread count on navigation', async ({ page, isMobile }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await openInbox(page, 128)
  await page.goto('/dashboard')
  const bell = page.locator('.notification-bell')
  await expect(bell).toHaveAccessibleName('Notifications, 128 unread')
  await expect(bell).toContainText('99+')
  if (!isMobile) {
    await expect(page.locator('.desktop-sidebar').getByRole('link', { name: 'Notifications, 128 unread' })).toBeVisible()
  }
  await bell.click()
  await expect(page).toHaveURL(/\/notifications$/)
})
