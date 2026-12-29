import { expect, test } from '@playwright/test'
import { setupAuthenticatedMocks } from './helpers/authMock'

test.use({ viewport: { width: 390, height: 844 } })

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await setupAuthenticatedMocks(page)
})

test('trailing slashes keep a single current destination and same-tab selection preserves history', async ({ page }) => {
  const dock = page.getByRole('navigation', { name: 'Primary mobile navigation' })
  await page.goto('/dashboard/')
  const home = dock.getByRole('link', { name: /Home/ })
  await expect(home).toHaveAttribute('aria-current', 'page')
  const length = await page.evaluate(() => history.length)
  await home.click()
  await expect(page).toHaveURL(/\/dashboard\/$/)
  expect(await page.evaluate(() => history.length)).toBe(length)
  await page.goto('/monitoring/?tab=goals')
  await expect(dock.locator('[aria-current]')).toHaveCount(1)
  const more = dock.getByRole('link', { name: 'More' })
  await expect(more).toHaveAttribute('aria-current', 'location')
  await more.click()
  await expect(page).toHaveURL(/\/more$/)
  await expect(more).toHaveAttribute('aria-current', 'page')
  await page.goBack()
  await expect(page).toHaveURL(/\/monitoring\/\?tab=goals$/)
  await expect(more).toHaveAttribute('aria-current', 'location')
})

test('tab labels, focus and selection stay inside the safe area with enlarged text', async ({ page }) => {
  await page.goto('/accounts')
  const dock = page.getByRole('navigation', { name: 'Primary mobile navigation' })
  await expect(dock).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const links = dock.getByRole('link')
  await expect(links).toHaveCount(5)
  await links.first().focus()
  for (let index = 1; index < 5; index++) {
    await page.keyboard.press('Tab')
    await expect(links.nth(index)).toBeFocused()
    await expect(links.nth(index)).toHaveCSS('outline-style', 'solid')
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
    document.documentElement.style.setProperty('--mobile-safe-bottom', '24px')
  })
  for (const [width, height, inset] of [[320, 568, 0], [390, 844, 44], [667, 320, 44]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(value => {
      document.documentElement.style.setProperty('--mobile-safe-left', value + 'px')
      document.documentElement.style.setProperty('--mobile-safe-right', value + 'px')
    }, inset)
    const failures = await links.evaluateAll((items, safeInset) => items.filter(item => {
      const label = item.querySelector('.mobile-dock-label')!
      const rect = item.getBoundingClientRect()
      const text = label.getBoundingClientRect()
      return rect.width < 44 || rect.height < 44 || rect.left < safeInset || rect.right > innerWidth - safeInset + .1
        || text.left < rect.left || text.right > rect.right || text.bottom > innerHeight - 24
        || label.scrollWidth > label.clientWidth + 1
    }).map(item => item.textContent), inset)
    expect(failures, `Clipped tabs at ${width}px`).toEqual([])
    const current = await dock.locator('[aria-current]').boundingBox()
    const indicator = await dock.locator('.mobile-dock-indicator').boundingBox()
    expect(indicator!.x).toBeCloseTo(current!.x, 0)
    expect(indicator!.width).toBeCloseTo(current!.width, 0)
  }
})
