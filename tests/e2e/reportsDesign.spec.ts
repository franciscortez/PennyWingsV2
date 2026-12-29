import { expect, test } from '@playwright/test'
import { setupRemainingMocks } from './helpers/remainingDesignFixtures'
import { remainingContrastAudit } from './helpers/remainingDesignAssertions'

for (const theme of ['light', 'dark']) {
  test(`Reports keeps signed amounts, chart contrast and month controls readable in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await setupRemainingMocks(page, { extreme: true })
    await page.goto('/reports')
    await expect(page.getByRole('heading', { name: 'Net cash flow' })).toBeVisible()
    await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), theme === 'dark')
    await expect(page.locator('.report-net')).toHaveText('-₱150.37')
    await expect(page.locator('.report-account')).toContainText('-₱1,234,567,890,123.37')
    await expect(page.locator('[data-chart-mark="category"]')).toHaveCount(6)
    expect((await remainingContrastAudit(page)).failures).toEqual([])
    await page.addStyleTag({ content: 'html { font-size: 200% }' })
    const trigger = page.getByRole('button', { name: /Report period/ })
    await trigger.click()
    const picker = page.getByRole('dialog', { name: 'Choose report month' })
    await expect(picker).toBeVisible()
    expect((await remainingContrastAudit(page)).failures).toEqual([])
    const failures = await page.locator('.reports-design :is(article, section, button, dialog, .report-line, .report-net)').evaluateAll(elements =>
      elements.filter(element => element.scrollWidth > element.clientWidth + 1)
        .map(element => element.className))
    expect(failures).toEqual([])
    const targets = await picker.getByRole('button').evaluateAll(buttons =>
      buttons.map(button => button.getBoundingClientRect()).every(rect => rect.width >= 44 && rect.height >= 44))
    expect(targets).toBe(true)
    await page.keyboard.press('Escape')
    await expect(picker).toBeHidden()
    await expect(trigger).toBeFocused()
  })
}

test('Reports distinguishes an unavailable first load from an empty month and supports retry', async ({ page }) => {
  await setupRemainingMocks(page)
  let unavailable = true
  await page.route('**/rest/v1/monthly_reports*', route => unavailable
    ? route.fulfill({ status: 503, json: { message: 'Unavailable' } })
    : route.fallback())
  await page.goto('/reports')
  const retry = page.getByRole('button', { name: 'Reload reports' })
  await expect(retry).toBeVisible({ timeout: 20000 })
  await expect(page.getByRole('heading', { name: /No report for/ })).toHaveCount(0)
  unavailable = false
  await retry.click()
  await expect(page.getByRole('heading', { name: 'Net cash flow' })).toBeVisible()
})
