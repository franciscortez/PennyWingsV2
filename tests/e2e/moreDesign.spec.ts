import { expect, test } from '@playwright/test'
import { setupAuthenticatedMocks } from './helpers/authMock'

test('Sign out fills its settings column and the desktop rail', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  await page.goto('/more')
  const preferences = page.getByRole('region', { name: 'Preferences' })
  const signOut = preferences.getByRole('button', { name: 'Sign out' })
  await expect(signOut).toBeVisible()
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    const column = await preferences.boundingBox()
    const button = await signOut.boundingBox()
    expect(button!.x).toBeCloseTo(column!.x, 0)
    expect(button!.width).toBeCloseTo(column!.width, 0)
    if (width === 390) {
      const quickAdd = await page.locator('.quick-add-fab').boundingBox()
      expect(button!.y + button!.height).toBeLessThan(quickAdd!.y)
    }
    if (width >= 768) {
      const rail = page.getByRole('complementary', { name: 'Desktop sidebar' })
      const appearance = await rail.getByRole('button', { name: /Appearance/ }).boundingBox()
      const logout = await rail.getByRole('button', { name: 'Sign out' }).boundingBox()
      expect(logout!.width).toBeCloseTo(appearance!.width, 0)
    }
  }
})

test('Sign out clears the sticky header, Quick Add and the dock in landscape', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 320 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await setupAuthenticatedMocks(page)
  await page.goto('/more')
  await page.locator('html').evaluate(root => {
    root.style.setProperty('--mobile-safe-top', '24px')
    root.style.setProperty('--mobile-safe-bottom', '34px')
  })
  const signOut = page.getByRole('main').getByRole('button', { name: 'Sign out' })
  await expect(signOut).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await signOut.scrollIntoViewIfNeeded()
  const header = await page.locator('.mobile-app-header').boundingBox()
  const quickAdd = await page.locator('.quick-add-fab').boundingBox()
  const button = await signOut.boundingBox()
  expect(button!.y).toBeGreaterThanOrEqual(header!.y + header!.height)
  expect(button!.y + button!.height).toBeLessThanOrEqual(quickAdd!.y)
})

test('More preserves whole avatar initials and long profile names at double text size', async ({ page }) => {
  const name = '👩🏽‍💻' + 'FamilyFinancialPlanning'.repeat(5) + '家計'
  await setupAuthenticatedMocks(page)
  await page.route('**/rest/v1/profiles*', route => route.fulfill({
    json: { id: 'test-user-id', full_name: name, avatar_url: null },
  }))
  await page.goto('/more')
  const profile = page.locator('.more-profile')
  await expect(profile.locator('.more-avatar')).toHaveText('👩🏽‍💻')
  await expect(profile.locator('.more-name')).toHaveText(name)
  await page.addStyleTag({ content: 'html { font-size: 200%; }' })
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 720 })
    if (width >= 768) await expect(page.locator('.rail-avatar')).toHaveText('👩🏽‍💻')
    await expect.poll(() => profile.evaluate(row => [row, ...row.querySelectorAll('span')].every(element =>
      element.scrollWidth <= element.clientWidth + 1 && element.scrollHeight <= element.clientHeight + 1
    ))).toBe(true)
  }
})

test('Quick Add leaves the current appearance readable on compact phones', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await setupAuthenticatedMocks(page)
  await page.goto('/more')
  const value = page.locator('.more-value')
  await expect(value).toBeInViewport()
  const fab = await page.locator('.quick-add-fab').boundingBox()
  const label = await value.boundingBox()
  expect(label!.x + label!.width).toBeLessThan(fab!.x)
})

test('More keeps preferences accessible and hides installation help in standalone mode', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true, configurable: true }))
  await page.goto('/more')
  const preferences = page.getByRole('region', { name: 'Preferences' })
  await expect(preferences).toBeVisible()
  await expect(preferences.getByText('Install on iPhone')).toHaveCount(0)
  const appearance = preferences.getByRole('button', { name: /Appearance/ })
  await expect(appearance).toContainText('System')
  await appearance.click()
  const dialog = page.getByRole('dialog', { name: 'Appearance' })
  await dialog.getByRole('radio', { name: /Dark/i }).click()
  await page.keyboard.press('Escape')
  await expect(appearance).toContainText('Dark')
  await expect(appearance).toBeFocused()
  await expect(preferences.getByRole('button', { name: 'Sign out' })).toBeEnabled()
})
