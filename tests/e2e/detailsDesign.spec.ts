import { expect, test } from '@playwright/test'

import { setupAuthenticatedMocks } from './helpers/authMock'

test.beforeEach(async ({ page }) => {
  await setupAuthenticatedMocks(page)
})

test('transaction details return focus, keep the ledger URL and open the existing editor', async ({ page }) => {
  await page.goto('/transactions')
  const opener = page.getByRole('button', { name: 'View transaction details for Coffee & Snacks' })
  const details = page.getByRole('dialog', { name: 'Transaction details' })
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    await opener.focus()
    await page.keyboard.press('Enter')
    await expect(details).toBeVisible()
    await expect(details).toContainText('-₱250.00')
    await expect(details).toContainText('Groceries')
    await expect(details).toContainText('BDO Debit')
    await expect(details).toContainText('Coffee & Snacks')
    await expect(details.getByRole('button', { name: 'Delete transaction' })).toBeEnabled()
    await page.keyboard.press('Escape')
    await expect(opener).toBeFocused()
    await expect(page).toHaveURL(/\/transactions$/)
  }
  await opener.click()
  await details.getByRole('button', { name: 'Edit transaction' }).click()
  await expect(details).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'Edit Transaction' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(opener).toBeFocused()
})

test('missing account relations stay distinct from cash in rows and details', async ({ page }) => {
  const defaults = { user_id: 'test-user-id', transaction_date: '2026-08-17', amount: 300 }
  await page.route('**/rest/v1/transactions*', route => route.fulfill({
    headers: { 'content-range': '0-1/2' },
    json: [
      { ...defaults, id: 'missing-card', description: 'Card spend', payment_method: 'card', type: 'expense' },
      { ...defaults, id: 'missing-destination', description: 'Cash move', payment_method: 'cash', type: 'transfer' },
    ],
  }))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/transactions')
  const rows = page.getByRole('article')
  await expect(rows.first().locator('.activity-account')).toContainText('Account unavailable')
  await expect(rows.last().locator('.activity-account')).toHaveText('Cash → Account unavailable')
  await rows.last().getByRole('button', { name: 'View transaction details for Cash move' }).click()
  const details = page.getByRole('dialog', { name: 'Transaction details' })
  await expect(details.getByText('Cash', { exact: true })).toBeVisible()
  await expect(details.getByText('Account unavailable')).toBeVisible()
})

test('transfer receipt keeps account names, amount, fee and long notes readable at 200% text', async ({ page }) => {
  const description = '家計 👨‍👧 ' + 'Transfer'.repeat(28)
  await page.route('**/rest/v1/transactions*', route => route.fulfill({
    headers: { 'content-range': '0-0/1' },
    json: [{
      id: 'transfer', user_id: 'test-user-id', type: 'transfer', amount: 999999999999.99,
      payment_method: 'card', transaction_date: '2026-08-17', description, fee_amount: 12.75,
      card: { card_name: 'Savings' }, to_wallet: { wallet_name: 'Family wallet' },
    }],
  }))
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/transactions')
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  await page.getByRole('button', { name: /^View transaction details for/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Transaction details' })
  for (const text of ['₱999,999,999,999.99', '₱12.75', 'Savings', 'Family wallet', description]) {
    await expect(dialog).toContainText(text)
  }
  expect(await dialog.locator('.modal-body, .modal-actions, dd, .txn-details-amount').evaluateAll(nodes =>
    nodes.every(node => node.scrollWidth <= node.clientWidth + 1))).toBe(true)
  await dialog.getByRole('button', { name: 'Close transaction details' }).click()
  await expect(dialog).toHaveCount(0)
})
