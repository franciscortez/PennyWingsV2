import { expect, test } from '@playwright/test'

import { setupAuthenticatedMocks } from './helpers/authMock'
import { blockUnmockedBackend, mockTransactionPage } from './helpers/modalFixtures'
import { openNewTransactionForm } from './helpers/newTransaction'

test.beforeEach(async ({ page }) => {
  await blockUnmockedBackend(page)
  await setupAuthenticatedMocks(page)
  await mockTransactionPage(page)
  await page.goto('/transactions')
  await expect(page.getByRole('heading', { name: 'Transaction History' })).toBeVisible()
})

test('large amounts and fees fit while type controls reflow at doubled text size', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const form = await openNewTransactionForm(page)
  await page.addStyleTag({ content: 'html { font-size: 200%; }' })
  await form.getByRole('radio', { name: 'Transfer', exact: true }).click()
  for (const field of [form.locator('#transaction-amount'), form.locator('#transaction-fee')]) {
    await field.fill('999999999999.99')
    await expect(field).toHaveValue('999,999,999,999.99')
    await expect.poll(() => field.evaluate(input => input.scrollWidth - input.clientWidth)).toBeLessThanOrEqual(1)
  }
  const types = form.getByRole('radiogroup', { name: 'Transaction type' }).getByRole('radio')
  await expect(types).toHaveCount(4)
  expect(await types.evaluateAll(items => items.every(item => item.clientHeight >= 44 && item.scrollWidth <= item.clientWidth + 1))).toBe(true)
  await expect(form.getByRole('button', { name: 'Save transfer' })).toBeInViewport()
})

test('validation returns to the first invalid field without dropping the note or date', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const form = await openNewTransactionForm(page)
  const amount = form.getByRole('textbox', { name: 'Amount (PHP)' })
  const note = form.locator('#transaction-note')
  const date = form.locator('#transaction-date')
  await amount.fill('-10')
  await form.getByRole('button', { name: 'Yesterday' }).click()
  const yesterday = await date.inputValue()
  await note.fill('送金 👩🏽‍💻')
  await form.getByRole('button', { name: 'Save expense' }).click()
  await expect(amount).toBeFocused()
  await expect(amount).toHaveAccessibleDescription('Amount must be greater than zero.')
  await amount.fill('200.00')
  await expect(amount).toHaveAttribute('aria-invalid', 'false')
  await expect(note).toHaveValue('送金 👩🏽‍💻')
  await expect(date).toHaveValue(yesterday)
})
