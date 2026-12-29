import { expect, test, type Page } from '@playwright/test'
import { setupRemainingMocks } from './helpers/remainingDesignFixtures'
import { remainingContrastAudit } from './helpers/remainingDesignAssertions'

async function openSettings(page: Page) {
  await setupRemainingMocks(page, { extreme: true })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/profile')
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
}

for (const theme of ['light', 'dark']) {
  test(`Settings keeps readable controls and wraps identity text in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await openSettings(page)
    await page.evaluate(dark => {
      document.documentElement.classList.toggle('dark', dark)
      document.documentElement.style.fontSize = '200%'
    }, theme === 'dark')
    const longName = '楊玲 👩🏽‍💻 Aleksandra Wiśniewska-Kowalczyk Željka Hân'
    await page.getByLabel('Full name').fill(longName)
    await expect(page.getByRole('heading', { name: longName })).toBeVisible()
    await page.getByRole('button', { name: 'Choose avatar 2' }).click()
    for (const view of ['General', 'Security', 'Danger']) {
      const button = page.getByRole('button', { name: view, exact: true })
      await button.click()
      await expect(button).toHaveAttribute('aria-pressed', 'true')
      expect(await page.locator('.profile-design button, .profile-design input').evaluateAll(controls =>
        controls.filter(control => {
          const { width, height, left, right } = control.getBoundingClientRect()
          return width < 43.5 || height < 43.5 || left < 0 || right > innerWidth + .5
        }).map(control => control.outerHTML),
      )).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      expect((await remainingContrastAudit(page)).failures).toEqual([])
    }
  })
}

test('Settings keeps the data reset separate from account deletion', async ({ page }) => {
  await openSettings(page)
  await page.getByRole('button', { name: 'Danger', exact: true }).click()
  const opener = page.getByRole('button', { name: 'Delete all my data' })
  await opener.click()
  const dialog = page.getByRole('dialog', { name: 'Delete all data' })
  const confirm = dialog.getByRole('button', { name: 'Delete all data' })
  await expect(confirm).toBeDisabled()
  await dialog.getByLabel('Type DELETE to confirm').fill('DELETE')
  await expect(confirm).toBeEnabled()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
  await opener.click()
  await expect(confirm).toBeDisabled()
})

test('Settings password visibility controls are independent and validation is announced', async ({ page }) => {
  await openSettings(page)
  await page.getByRole('button', { name: 'Security', exact: true }).click()
  const password = page.getByLabel('New password', { exact: true })
  const confirmation = page.getByLabel('Confirm new password')
  await page.getByRole('button', { name: 'Show password confirmation' }).click()
  await expect(confirmation).toHaveAttribute('type', 'text')
  await expect(password).toHaveAttribute('type', 'password')
  await password.fill('fixture-password')
  await confirmation.fill('mismatch')
  await page.getByRole('button', { name: 'Change password', exact: true }).click()
  await expect(confirmation).toHaveAccessibleDescription('Passwords do not match.')
})

test('failed profile reads keep saved details protected until retry succeeds', async ({ page }) => {
  await setupRemainingMocks(page)
  let unavailable = true
  await page.route('**/rest/v1/profiles*', route => unavailable
    ? route.fulfill({ status: 400, json: { message: 'Profile unavailable' } })
    : route.fallback())
  await page.goto('/profile')
  const retry = page.getByRole('button', { name: 'Retry profile' })
  await expect(retry).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save profile' })).toHaveCount(0)
  unavailable = false
  await retry.click()
  await expect(page.getByLabel('Full name')).toHaveValue('Fixture User')
  await expect(page.getByRole('button', { name: 'Save profile' })).toBeEnabled()
})
