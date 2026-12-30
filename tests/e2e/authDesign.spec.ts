import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 320, height: 568 } })

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

for (const storage of ['saved Dark', 'blocked storage on a dark device']) {
  test(`login starts dark with ${storage} before the application loads`, async ({ page }) => {
    if (storage === 'saved Dark') {
      await page.emulateMedia({ colorScheme: 'light' })
      await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
    } else {
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
        get() { throw new DOMException('Storage blocked', 'SecurityError') },
      }))
    }

    let resume!: () => void
    const paused = new Promise<void>(resolve => { resume = resolve })
    await page.route('**/src/main.tsx*', async route => {
      await paused
      await route.continue()
    }, { times: 1 })
    await page.goto('/login', { waitUntil: 'commit' })
    const root = page.locator('html')
    const chrome = page.locator('meta[name="theme-color"][media="all"]')
    try {
      const loader = page.getByRole('main', { name: 'Loading PennyWings' })
      await expect(loader).toBeVisible()
      await expect(loader).toHaveCSS('background-color', 'rgb(2, 6, 23)')
      await expect(root).toHaveCSS('color-scheme', 'dark')
      await expect(chrome).toHaveAttribute('content', '#020617')
    } finally {
      resume()
    }
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
    await expect(root).toHaveClass(/dark/)
    await expect(root).toHaveCSS('color-scheme', 'dark')
    await expect(page.getByLabel('Email address')).toHaveCSS('color-scheme', 'dark')
    await expect(chrome).toHaveAttribute('content', '#020617')
  })
}

test('auth screens reflow at double text size and honor the saved theme without changing it', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
  await page.emulateMedia({ colorScheme: 'light' })
  for (const path of ['/login', '/signup', '/forgot-password', '/reset-password']) {
    await page.goto(path)
    await expect(page.getByRole('form')).toBeVisible()
    await page.addStyleTag({ content: 'html { font-size: 200%; }' })
    await page.evaluate(() => document.fonts.ready)
    await expect(page.locator('.auth-shell')).toHaveCSS('color-scheme', 'dark')
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark')
    const clipped = await page.locator('header, main, form, h1, button, a, label, input').evaluateAll(items =>
      items.filter(item => {
        const box = item.getBoundingClientRect()
        return box.width && (box.left < -1 || box.right > innerWidth + 1 ||
          (!item.matches('input') && item.clientWidth && item.scrollWidth > item.clientWidth + 1))
      }).map(item => item.tagName)
    )
    expect(clipped, path).toEqual([])
  }
})

test('theme changes and password visibility keep a long sign-in draft intact', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/login')
  const email = page.getByLabel('Email address')
  const password = page.getByLabel('Password', { exact: true })
  const address = 'alexandra.wisniewska+household-budget@northwind-industries.example.com'
  await expect(email).toHaveAttribute('autocomplete', 'username')
  await email.fill(address)
  await password.fill('家計簿🌱')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('.auth-shell')).toHaveCSS('color-scheme', 'dark')
  const reveal = page.getByRole('button', { name: 'Show password' })
  await reveal.click()
  await expect(password).toHaveAttribute('type', 'text')
  await expect(password).toHaveValue('家計簿🌱')
  await expect(email).toHaveValue(address)
  await reveal.click()
  await expect(password).toHaveAttribute('type', 'password')
  await expect(password).toHaveAttribute('autocomplete', 'current-password')
  await expect(page.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute('href', '/forgot-password')
})
