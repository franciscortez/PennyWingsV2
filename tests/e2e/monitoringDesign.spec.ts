import { expect, test } from '@playwright/test'
import { setupRemainingMocks } from './helpers/remainingDesignFixtures'
import { remainingContrastAudit } from './helpers/remainingDesignAssertions'

for (const theme of ['light', 'dark']) {
  test(`Monitoring reflows at doubled text with usable controls and contrast in ${theme} mode`, async ({ page }) => {
    test.setTimeout(90_000)
    await setupRemainingMocks(page, { extreme: true })
    await page.setViewportSize({ width: 320, height: 568 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const tab of ['budgets', 'goals']) {
      await page.goto(`/monitoring?tab=${tab}`)
      await expect(page.getByRole('progressbar')).toBeVisible()
      await page.evaluate(mode => {
        document.documentElement.classList.toggle('dark', mode === 'dark')
        document.documentElement.style.fontSize = '200%'
      }, theme)
      const controls = page.locator('.monitoring-design button')
      expect(await controls.evaluateAll(elements => elements.filter(element => {
        const { width, height } = element.getBoundingClientRect()
        return width < 44 || height < 44
      }).map(element => element.outerHTML))).toEqual([])
      const open = page.getByRole('button', { name: tab === 'goals' ? 'New goal' : 'New budget', exact: true })
      await open.focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('dialog')).toBeVisible()
      expect((await remainingContrastAudit(page)).failures).toEqual([])
      const failures = await page.locator('.monitoring-design :is(article, section, h2, p, button, dd), .app-design-modal, .app-design-modal :is(button, select)').evaluateAll(elements =>
        elements.filter(element => element.clientWidth && element.scrollWidth > element.clientWidth + 1)
          .map(element => [element.tagName, element.className]))
      expect(failures).toEqual([])
      await page.keyboard.press('Escape')
      await expect(open).toBeFocused()
    }
  })
}

test('Monitoring separates unavailable plans from an empty account and retries the query', async ({ page }) => {
  await setupRemainingMocks(page)
  let unavailable = true
  await page.route('**/rest/v1/budgets*', route => unavailable
    ? route.fulfill({ status: 503, json: { message: 'Unavailable' } })
    : route.fallback())
  await page.goto('/monitoring')
  await expect(page.getByRole('heading', { name: 'Your plans are unavailable' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('heading', { name: 'No budgets yet' })).toHaveCount(0)
  await expect(page.getByLabel('Plan summary')).toHaveCount(0)
  unavailable = false
  await page.getByRole('button', { name: 'Reload plans' }).click()
  await expect(page.getByRole('progressbar', { name: 'Groceries budget usage' })).toBeVisible()
})

test('switching monitoring views from the keyboard keeps the selected control focused', async ({ page }) => {
  await setupRemainingMocks(page)
  await page.goto('/monitoring?tab=budgets')
  const goals = page.getByRole('button', { name: 'Goals', exact: true })
  await goals.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('progressbar', { name: 'Emergency reserve savings progress' })).toBeVisible()
  await expect(goals).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Space')
  await expect(page.getByRole('progressbar', { name: 'Groceries budget usage' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Budgets', exact: true })).toBeFocused()
})
