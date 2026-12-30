import { expect, test } from '@playwright/test'

import { setupAuthenticatedMocks } from './helpers/authMock'

test.use({ viewport: { width: 390, height: 844 } })

test('the landing page and sign-in form follow changes from another tab', async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.goto('/')
  const heading = page.getByRole('heading', { level: 1 })
  await expect(heading).toBeVisible()
  const lightInk = await heading.evaluate(element => getComputedStyle(element).color)
  const lightPaper = await page.locator('footer').evaluate(element => getComputedStyle(element).backgroundColor)
  const other = await context.newPage()
  await other.goto('/terms-and-conditions')
  await other.evaluate(() => localStorage.setItem('theme', 'dark'))
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  await expect(heading).not.toHaveCSS('color', lightInk)
  await expect(page.locator('footer')).not.toHaveCSS('background-color', lightPaper)
  await page.getByRole('main').getByRole('link', { name: 'Sign in', exact: true }).click()
  const email = page.getByLabel('Email address')
  await expect(email).toHaveCSS('color-scheme', 'dark')
  await email.fill('sample@example.com')
  await other.evaluate(() => localStorage.removeItem('theme'))
  await expect(email).toHaveCSS('color-scheme', 'light')
  await expect(email).toHaveValue('sample@example.com')
  await expect(page.locator('meta[name="theme-color"][media="all"]')).toHaveAttribute('content', '#c94466')
  await other.close()
})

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
