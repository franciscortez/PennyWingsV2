import { expect, test } from '@playwright/test'
import { setupAuthenticatedMocks } from './helpers/authMock'

test.beforeEach(async ({ page }) => {
  await setupAuthenticatedMocks(page)
})

test('a failed debt query never displays missing balances as zero and supports retry', async ({ page }) => {
  let fail = true
  await page.route('**/rest/v1/debts*', route => fail
    ? route.fulfill({ status: 503, json: { message: 'Could not load accounts' } })
    : route.fallback())
  await page.goto('/debts')
  await expect(page.getByRole('heading', { name: 'Debts are unavailable' })).toBeVisible({ timeout: 15000 })
  await expect(page.getByRole('region', { name: 'Debt summary metrics' })).toHaveCount(0)
  await expect(page.getByText('No active debts')).toHaveCount(0)
  fail = false
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page.getByRole('row', { name: 'Debt: Atome' })).toBeVisible()
  await expect(page.getByRole('progressbar', { name: 'Overall debt payoff progress' })).toHaveAttribute('aria-valuenow', '50')
})

test('status labels and counts fit at 320px with normal and double text size', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  await page.goto('/debts')
  await expect(page.getByRole('row', { name: 'Debt: Atome' })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)

  for (const size of ['100%', '200%']) {
    await page.evaluate(fontSize => { document.documentElement.style.fontSize = fontSize }, size)
    for (const [label, count] of [['Active', '1'], ['Settled', '0'], ['Archived', '0']]) {
      const button = page.getByRole('button', { name: new RegExp('^' + label) })
      for (const text of [label, count]) {
        const part = button.getByText(text, { exact: true })
        await expect(part).toBeVisible()
        const lines = await part.evaluate(element => {
          const range = document.createRange()
          range.selectNodeContents(element)
          return range.getClientRects().length
        })
        expect(lines, label + ' at ' + size).toBe(1)
      }
      const fits = await button.evaluate(element => {
        const bounds = element.getBoundingClientRect()
        return bounds.left >= 0 && bounds.right <= window.innerWidth && element.scrollWidth <= element.clientWidth + 1
      })
      expect(fits, label + ' at ' + size).toBe(true)
    }
  }
})

test('long notes, provider names and exact peso amounts fit narrow screens at double text size', async ({ page }) => {
  const provider = 'Metropolitan Bank International Student Assistance and Loan Servicing Corporation'
  const note = '🏠 家族の引っ越し · Housing and relocation expenses. '.repeat(10)
  await page.route('**/rest/v1/debts*', route => route.fulfill({
    json: [{
      id: 'debt-1',
      user_id: 'test-user-id',
      provider_name: provider,
      debt_type: 'personal_loan',
      original_amount: 999999999999.99,
      outstanding_amount: 999999999999.99,
      due_date: null,
      note,
      status: 'outstanding',
      paid_at: null,
      created_at: '2026-10-01T00:00:00Z',
      updated_at: '2026-10-01T00:00:00Z',
    }],
  }))
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/debts')
  const row = page.getByRole('row', { name: 'Debt: ' + provider, exact: true })
  await expect(row).toBeVisible()
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
  await row.getByText('View note').click()
  await expect(row.getByText(note.trim())).toBeVisible()
  await expect(row).toContainText('₱999,999,999,999.99')
  await expect(row).toContainText('No due date')
  await expect(row.getByRole('button', { name: 'Pay', exact: true })).toBeEnabled()
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    const overflow = await page.locator('main :is(th, td, strong, button, [aria-label="Debt summary metrics"])')
      .evaluateAll(nodes => nodes.filter(node => node.clientWidth > 2 && node.scrollWidth > node.clientWidth + 1)
        .map(node => node.className))
    expect(overflow).toEqual([])
  }
})

test('the actions menu stays within a narrow viewport for every debt status', async ({ page }) => {
  await page.route('**/rest/v1/debts*', route => route.fulfill({
    json: ['outstanding', 'paid', 'archived'].map(status => ({
      id: status,
      user_id: 'test-user-id',
      provider_name: 'Atome',
      debt_type: 'bnpl',
      original_amount: 1000,
      outstanding_amount: status === 'outstanding' ? 1000 : 0,
      status,
      due_date: null,
      note: null,
      paid_at: null,
      created_at: '2026-10-01T00:00:00Z',
      updated_at: '2026-10-01T00:00:00Z',
    })),
  }))
  await page.goto('/debts')
  const actions = page.getByRole('button', { name: 'Actions for Atome' })
  const menu = page.getByRole('menu', { name: 'Debt actions' })
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 })
    for (const size of ['100%', '200%']) {
      await page.evaluate(fontSize => { document.documentElement.style.fontSize = fontSize }, size)
      for (const tab of [/^Active/, /^Settled/, /^Archived/]) {
        const status = page.getByRole('button', { name: tab })
        await status.click()
        await expect(status).toHaveAttribute('aria-pressed', 'true')
        await actions.evaluate(button => button.scrollIntoView({ block: 'center', behavior: 'instant' }))
        await actions.press('Enter')
        await expect(menu).toBeVisible()
        await expect(menu.getByRole('menuitem').first()).toBeFocused()
        const bounds = await menu.evaluate(element => {
          const rect = element.getBoundingClientRect()
          return { left: rect.left, right: rect.right, overflow: element.scrollWidth - element.clientWidth }
        })
        expect(bounds.left).toBeGreaterThanOrEqual(0)
        expect(bounds.right).toBeLessThanOrEqual(width)
        expect(bounds.overflow).toBeLessThanOrEqual(1)
        await page.keyboard.press('Escape')
        await expect(actions).toBeFocused()
      }
    }
  }
})

test('search matches the displayed debt type as well as its abbreviation', async ({ page }) => {
  await page.goto('/debts')
  const search = page.getByRole('searchbox', { name: 'Search debts' })
  const row = page.getByRole('row', { name: 'Debt: Atome' })
  await search.fill('personal loan')
  await expect(page.getByText('No matching debts found')).toBeVisible()
  await search.fill('Buy Now Pay Later')
  await expect(row).toBeVisible()
  await search.fill('BNPL')
  await expect(row).toBeVisible()
})
