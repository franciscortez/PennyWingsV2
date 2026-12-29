import { expect, test } from '@playwright/test'

import { setupAuthenticatedMocks } from './helpers/authMock'

test.use({ viewport: { width: 390, height: 844 } })

test('Terms keeps every section reachable from the compact index and by deep link', async ({ page }) => {
  await page.goto('/terms-and-conditions')
  const index = page.getByRole('navigation', { name: 'Terms sections' })
  await expect(page.getByRole('heading', { name: 'Legal review notice' })).toBeVisible()
  await expect(index).toBeHidden()
  await page.getByText('On this page', { exact: true }).click()
  const links = index.getByRole('link')
  await expect(links).toHaveCount(12)
  for (const link of await links.all()) {
    const id = await link.getAttribute('href')
    await expect(page.locator('article' + id).getByRole('heading')).toContainText(await link.innerText().then(t => t.replace(/^\d+\s*/, '')))
  }
  await index.getByRole('link', { name: 'Financial data and user-entered records' }).click()
  const article = page.locator('#financial-data-and-records')
  await expect(article).toBeInViewport()
  await page.reload()
  await expect(article).toBeInViewport()
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(index).toBeVisible()
  await expect(page.getByRole('link', { name: 'Create Account' })).toHaveAttribute('href', '/signup')
})

test('public pages honor dark appearance, enlarged text and back navigation', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
  await page.goto('/terms-and-conditions')
  await page.getByRole('heading', { name: 'Terms and Conditions' }).waitFor()
  await page.goto('/missing-destination')
  await expect(page.locator('main[data-theme="dark"]')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to Home' })).toHaveAttribute('href', '/')
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.getByRole('button', { name: 'Go Back' }).click()
  await expect(page).toHaveURL(/terms-and-conditions$/)
})

test('signed-in visitors can return from an unknown address to the dashboard', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  await page.goto('/missing-destination')
  await page.getByRole('link', { name: 'Back to Dashboard' }).click()
  await expect(page).toHaveURL(/dashboard$/)
})
