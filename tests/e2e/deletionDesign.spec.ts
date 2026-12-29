import { expect, test, type Page } from '@playwright/test'

import { setupAuthenticatedMocks } from './helpers/authMock'
import { blockUnmockedBackend } from './helpers/modalFixtures'

const endpoint = '**/rest/v1/rpc/delete_transaction*'
const trigger = (page: Page) => page.getByRole('button', { name: 'Delete transaction Coffee & Snacks' })
const confirmation = (page: Page) => page.getByRole('dialog', { name: 'Delete transaction?' })

test.beforeEach(async ({ page }) => {
  await blockUnmockedBackend(page)
  await setupAuthenticatedMocks(page)
})

test('deletion identifies the transaction, defaults to Cancel, and restores direct and nested focus', async ({ page }) => {
  let requests = 0
  await page.route(endpoint, route => {
    requests += 1
    return route.abort()
  })
  await page.goto('/transactions')
  await trigger(page).click()
  const dialog = confirmation(page)
  await expect(dialog).toHaveAccessibleDescription('The balance changes will be reversed.')
  await expect(dialog).toContainText('Coffee & Snacks')
  await expect(dialog).toContainText('BDO Debit')
  await expect(dialog).toContainText('-₱250.00')
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(trigger(page)).toBeFocused()
  await page.getByRole('button', { name: 'View transaction details for Coffee & Snacks' }).click()
  const details = page.getByRole('dialog', { name: 'Transaction details' })
  const nested = details.getByRole('button', { name: 'Delete transaction', exact: true })
  await nested.click()
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(nested).toBeFocused()
  expect(requests).toBe(0)
})

test('one confirmation sends one checked request even on repeated activation', async ({ page }) => {
  const requests: unknown[] = []
  let release!: () => void
  const response = new Promise<void>(resolve => { release = resolve })
  await page.route(endpoint, async route => {
    requests.push(route.request().postDataJSON())
    await response
    await route.fulfill({ json: null })
  })
  await page.goto('/transactions')
  await trigger(page).click()
  const dialog = confirmation(page)
  try {
    await dialog.getByRole('button', { name: 'Delete', exact: true }).evaluate(button => {
      if (!(button instanceof HTMLButtonElement)) throw new Error('Expected a native delete button')
      button.click()
      button.click()
    })
    await expect.poll(() => requests.length).toBe(1)
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeVisible()
  } finally {
    release()
  }
  await expect(dialog).toHaveCount(0)
  await expect(page.getByText('Transaction deleted.', { exact: true })).toBeVisible()
  expect(requests).toEqual([{ p_id: 'tx-1' }])
})

test('a failed removal keeps the record and shows the application error', async ({ page }) => {
  await page.route(endpoint, route => route.fulfill({ status: 400, json: { message: 'Unable to delete this entry.' } }))
  await page.goto('/transactions')
  await trigger(page).click()
  await confirmation(page).getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByText('Something went wrong.', { exact: true })).toBeVisible()
  await expect(trigger(page)).toBeVisible()
})
