import { expect, test } from '@playwright/test'

import { setupAuthenticatedMocks } from './helpers/authMock'

test.use({ viewport: { width: 320, height: 568 } })

test('long wallet names leave the account details, confirmation and precise balance reachable', async ({ page }) => {
  const name = '海外支出👩🏽‍💻PersonalAccount'.repeat(6)
  await setupAuthenticatedMocks(page)
  await page.route('**/rest/v1/e_wallets*', route => route.fulfill({
    json: [{
      id: 'wallet-long',
      user_id: 'test-user-id',
      wallet_name: name,
      wallet_type: 'other',
      balance: -999999999999.99,
      is_active: true,
    }],
  }))
  await page.goto('/transactions')
  await page.getByRole('button', { name: 'Quick add transaction' }).click()
  await page.getByRole('textbox', { name: 'Amount (PHP)' }).fill('1250.75')
  await page.addStyleTag({ content: 'html { font-size: 200%; }' })
  const tile = page.getByRole('button', { name: /Payment Method/ })
  await tile.click()
  const sheet = page.getByRole('dialog', { name: 'Pay with' })
  await sheet.getByRole('radio', { name: 'Wallets 1' }).click()
  const confirm = sheet.getByRole('button', { name: 'Use anyway' })
  await expect(confirm).toHaveAccessibleDescription(/-₱999,999,999,999\.99.*Short by/)
  await expect(confirm).toBeInViewport({ ratio: 1 })
  const details = sheet.locator('.source-details')
  await expect(details).toContainText(name)
  await details.getByText(/Short by/).scrollIntoViewIfNeeded()
  await expect(details.getByText(/Short by/)).toBeInViewport()
  await confirm.click()
  await expect(tile).toBeFocused()
  await expect(tile).toContainText(name)
  await expect(tile).toContainText('-₱999,999,999,999.99')
  expect(await tile.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
})
