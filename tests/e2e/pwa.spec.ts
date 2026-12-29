import { expect, test } from '@playwright/test'
import { setupAuthenticatedMocks } from './helpers/authMock'

test('only one layer reserves each device inset as the phone rotates', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Safe area emulation uses Chromium DevTools')
  await setupAuthenticatedMocks(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const session = await page.context().newCDPSession(page)
  const portrait = async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34, left: 0, right: 0 } })
  }
  await portrait()
  await page.goto('/more')
  await page.getByRole('button', { name: /AI Assistant/ }).click()
  const assistant = page.locator('.mobile-assistant')
  await expect(assistant).toHaveCSS('padding-top', '47px')
  await expect(assistant.locator('header')).toHaveCSS('padding-top', '12px')
  await expect(assistant).toHaveCSS('padding-bottom', '34px')
  await expect(assistant.locator('form')).toHaveCSS('padding-bottom', '12px')
  await page.locator('html').evaluate(el => { el.dataset.keyboard = 'true' })
  await expect(assistant).toHaveCSS('padding-bottom', '0px')
  await page.locator('html').evaluate(el => { delete el.dataset.keyboard })
  await page.setViewportSize({ width: 667, height: 360 })
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 21, left: 44, right: 44 } })
  await expect(assistant).toHaveCSS('padding-left', '44px')
  await expect(assistant).toHaveCSS('padding-right', '44px')
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(assistant).toHaveCSS('right', '68px')
  await page.goto('/dashboard')
  await expect(page.locator('.dashboard-design')).toHaveCSS('padding-right', '0px')
  await portrait()
  await page.goto('/transactions')
  await page.getByRole('button', { name: 'Quick add transaction' }).click()
  await page.getByRole('button', { name: /Payment Method/ }).click()
  await expect(page.locator('.source-sheet')).toHaveCSS('padding-bottom', '0px')
  await expect(page.locator('.source-sheet .modal-actions')).toHaveCSS('padding-bottom', '34px')
})

test('serves a standalone manifest with correctly sized butterfly icons', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest')
  expect(response.ok()).toBe(true)
  expect(response.headers()['content-type']).toMatch(/application\/(?:manifest\+json|json)/)
  const manifest = await response.json()
  expect(manifest).toMatchObject({ name: 'PennyWings', short_name: 'PennyWings', id: '/', start_url: '/dashboard', scope: '/', display: 'standalone', theme_color: '#c94466', background_color: '#fffafd' })
  expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual(['192x192', '512x512'])
  for (const icon of manifest.icons) {
    const image = await request.get(icon.src)
    expect(image.ok()).toBe(true)
    const png = await image.body()
    const [width, height] = icon.sizes.split('x').map(Number)
    expect(png.subarray(1, 4).toString()).toBe('PNG')
    expect(png.readUInt32BE(16)).toBe(width)
    expect(png.readUInt32BE(20)).toBe(height)
    expect(icon.purpose).toBe('any')
  }
})

test('browser theme color follows the saved app theme and toggles', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  await page.emulateMedia({ colorScheme: 'light' })
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto('/dashboard')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect(page.locator('meta[name="theme-color"][media="all"]')).toHaveAttribute('content', '#020617')
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest')
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content', 'yes')
  await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute('content', 'default')
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'PennyWings')
  await page.getByRole('link', { name: 'More', exact: true }).click()
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(page.locator('meta[name="theme-color"][media="all"]')).toHaveAttribute('content', '#c94466')
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('light')
})

test('a public route uses light browser chrome without overwriting the saved dark theme', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
  await page.goto('/forgot-password')
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible()
  await expect(page).toHaveURL(/\/forgot-password$/)
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await expect(page.locator('meta[name="theme-color"][media="all"]')).toHaveAttribute('content', '#c94466')
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark')
})

test('follows live OS theme changes until the user chooses a theme', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/dashboard')
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light dark')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull()
})

test('signed-out standalone start follows the existing login guard', async ({ page }) => {
  await page.route('**/auth/v1/**', (route) => route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }))
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('navigation', { name: 'Primary mobile navigation' })).toHaveCount(0)
})

test('standalone layout clears top and landscape safe areas', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  await page.setViewportSize({ width: 667, height: 320 })
  await page.goto('/dashboard')
  await expect(page.getByRole('navigation', { name: 'Primary mobile navigation' })).toBeVisible()
  // Browser emulation cannot install a PWA. Activate the shipped CSS media rule
  // itself, rather than injecting a duplicate that could conceal a missing rule.
  const activated = await page.evaluate(() => {
    let count = 0
    const visit = (rules: CSSRuleList) => {
      for (const rule of Array.from(rules)) {
        if (rule instanceof CSSMediaRule && rule.conditionText.includes('display-mode: standalone')) {
          rule.media.mediaText = 'all'
          count += 1
        }
        if ('cssRules' in rule) visit((rule as CSSGroupingRule).cssRules)
      }
    }
    for (const sheet of Array.from(document.styleSheets)) visit(sheet.cssRules)
    return count
  })
  expect(activated).toBeGreaterThan(0)
  await page.locator('.app-layout').evaluate((element) => {
    const style = (element as HTMLElement).style
    style.setProperty('--mobile-safe-top', '24px')
    style.setProperty('--mobile-safe-left', '44px')
    style.setProperty('--mobile-safe-right', '44px')
  })
  const content = await page.locator('.app-content').evaluate((element) => {
    const style = getComputedStyle(element)
    return { top: style.paddingTop, left: style.paddingLeft, right: style.paddingRight }
  })
  expect(content).toEqual({ top: '48px', left: '44px', right: '44px' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(667)
})
