import { expect, test, type Locator } from '@playwright/test'

import { setupAuthenticatedMocks } from './helpers/authMock'

async function measureOptionContrast(option: Locator) {
  return option.evaluate(async (element) => {
    void getComputedStyle(element).backgroundColor
    await Promise.all(
      [element, ...element.querySelectorAll('*')].flatMap((node) =>
        node.getAnimations().map((animation) => animation.finished.catch(() => undefined)),
      ),
    )
    const context = document.createElement('canvas').getContext('2d')!
    const rgba = (color: string) => {
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = color
      context.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data
      return [r, g, b, a / 255]
    }
    const composite = (fg: number[], bg: number[]) => [
      ...fg.slice(0, 3).map((value, index) => value * fg[3] + bg[index] * (1 - fg[3])),
      1,
    ]
    const luminance = (color: number[]) => color.slice(0, 3)
      .map((value) => value / 255)
      .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
      .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0)
    const ratio = (first: number[], second: number[]) => {
      const a = luminance(first)
      const b = luminance(second)
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    }
    const resolvedBackground = (node: Element) => {
      const ancestors: Element[] = []
      for (let current: Element | null = node; current; current = current.parentElement) {
        ancestors.unshift(current)
      }
      let bg = [255, 255, 255, 1]
      for (const ancestor of ancestors) {
        bg = composite(rgba(getComputedStyle(ancestor).backgroundColor), bg)
      }
      return bg
    }
    const optionBg = resolvedBackground(element)
    const panelBg = resolvedBackground(element.parentElement!)
    const label = element.querySelector('.appearance-option-label')!
    const hint = element.querySelector('.appearance-option-hint')!
    const indicator = element.querySelector('.appearance-option-indicator')!
    const labelColor = composite(rgba(getComputedStyle(label).color), optionBg)
    const hintColor = composite(rgba(getComputedStyle(hint).color), optionBg)
    const borderColor = composite(rgba(getComputedStyle(element).borderTopColor), panelBg)
    const indicatorBg = composite(rgba(getComputedStyle(indicator).backgroundColor), optionBg)
    return {
      labelRatio: ratio(labelColor, optionBg),
      hintRatio: ratio(hintColor, optionBg),
      borderRatio: ratio(borderColor, panelBg),
      indicatorRatio: ratio(indicatorBg, optionBg),
    }
  })
}

test.describe('Appearance selection', () => {
  test.beforeEach(async ({ page }) => {
    await setupAuthenticatedMocks(page)
  })

  test('More lets users select Light, Dark, and System with live OS updates and persistence', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/more')

    const trigger = page.locator('.more-page').getByRole('button', { name: /Appearance/ })
    await expect(trigger).toContainText('System')
    await expect(trigger).not.toContainText('Dark')
    await expect(page.locator('html')).toHaveClass(/dark/)

    const triggerBox = await trigger.boundingBox()
    expect(triggerBox!.height).toBeGreaterThanOrEqual(48)

    await trigger.click()
    const dialog = page.getByRole('dialog', { name: 'Appearance' })
    const radiogroup = dialog.getByRole('radiogroup', { name: 'Appearance' })
    const systemRadio = radiogroup.getByRole('radio', { name: /System/i })
    const lightRadio = radiogroup.getByRole('radio', { name: /Light/i })
    const darkRadio = radiogroup.getByRole('radio', { name: /Dark/i })

    await expect(systemRadio).toHaveAttribute('aria-checked', 'true')
    await expect(systemRadio).toContainText('Matches your device (Dark)')
    await expect(systemRadio).toBeFocused()

    const darkMetrics = await measureOptionContrast(systemRadio)
    expect(darkMetrics.labelRatio).toBeGreaterThanOrEqual(4.5)
    expect(darkMetrics.hintRatio).toBeGreaterThanOrEqual(4.5)
    expect(darkMetrics.borderRatio).toBeGreaterThanOrEqual(3)
    expect(darkMetrics.indicatorRatio).toBeGreaterThanOrEqual(3)

    await lightRadio.click()
    await expect(lightRadio).toHaveAttribute('aria-checked', 'true')
    await expect(page.locator('html')).not.toHaveClass(/dark/)
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('light')

    const lightMetrics = await measureOptionContrast(lightRadio)
    expect(lightMetrics.labelRatio).toBeGreaterThanOrEqual(4.5)
    expect(lightMetrics.hintRatio).toBeGreaterThanOrEqual(4.5)
    expect(lightMetrics.borderRatio).toBeGreaterThanOrEqual(3)
    expect(lightMetrics.indicatorRatio).toBeGreaterThanOrEqual(3)

    await darkRadio.click()
    await expect(darkRadio).toHaveAttribute('aria-checked', 'true')
    await expect(page.locator('html')).toHaveClass(/dark/)
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark')

    await page.reload()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await expect(page.locator('.more-page').getByRole('button', { name: /Appearance/ })).toContainText('Dark')

    await page.locator('.more-page').getByRole('button', { name: /Appearance/ }).click()
    const reopened = page.getByRole('dialog', { name: 'Appearance' })
    const reopenedSystem = reopened.getByRole('radio', { name: /System/i })
    await reopenedSystem.click()
    await expect(reopenedSystem).toHaveAttribute('aria-checked', 'true')
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull()

    await page.emulateMedia({ colorScheme: 'light' })
    await expect(page.locator('html')).not.toHaveClass(/dark/)
    await expect(reopenedSystem).toContainText('Matches your device (Light)')

    await page.emulateMedia({ colorScheme: 'dark' })
    await expect(page.locator('html')).toHaveClass(/dark/)
    await expect(reopenedSystem).toContainText('Matches your device (Dark)')

    await page.keyboard.press('Escape')
    await expect(reopened).toHaveCount(0)
    await expect(page.locator('.more-page').getByRole('button', { name: /Appearance/ })).toBeFocused()

    await page.reload()
    await expect(page.locator('.more-page').getByRole('button', { name: /Appearance/ })).toContainText('System')
    await expect(page.locator('html')).toHaveClass(/dark/)
  })

  test('desktop sidebar supports expanded and collapsed Appearance triggers with keyboard navigation', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.startsWith('Mobile'), 'Desktop sidebar only renders at md+ viewports.')
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/dashboard')

    const sidebar = page.getByRole('complementary', { name: 'Desktop sidebar' })
    const collapsedTrigger = sidebar.getByRole('button', { name: 'Appearance: System' })
    await collapsedTrigger.hover()
    await expect(page.getByRole('tooltip', { name: 'Appearance: System', exact: true })).toBeVisible()

    await collapsedTrigger.click()
    const dialog = page.getByRole('dialog', { name: 'Appearance' })
    await expect(dialog.getByRole('radio', { name: /System/i })).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(dialog.getByRole('radio', { name: /Light/i })).toHaveAttribute('aria-checked', 'true')
    await expect(page.locator('html')).not.toHaveClass(/dark/)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(sidebar.getByRole('button', { name: 'Appearance: Light' })).toBeFocused()

    await sidebar.getByRole('button', { name: 'Expand sidebar' }).click()
    const expandedTrigger = sidebar.getByRole('button', { name: 'Appearance: Light' })
    await expect(expandedTrigger).toContainText('Appearance')
    await expect(expandedTrigger).toContainText('Light')

    await expandedTrigger.click()
    await page.keyboard.press('ArrowUp')
    await expect(page.getByRole('dialog', { name: 'Appearance' }).getByRole('radio', { name: /System/i })).toHaveAttribute('aria-checked', 'true')
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.keyboard.press('Escape')
    await expect(sidebar.getByRole('button', { name: 'Appearance: System' })).toBeFocused()

    await page.reload()
    await expect(sidebar.getByRole('button', { name: 'Appearance: System' })).toContainText('System')
    await expect(page.locator('html')).toHaveClass(/dark/)
  })

  test('Break UI: 320px at 200% text scaling, forced-colors, and reduced motion', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce', forcedColors: 'active' })
    await page.goto('/more')
    await page.addStyleTag({ content: 'html { font-size: 200%; }' })

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)

    const trigger = page.locator('.more-page').getByRole('button', { name: /Appearance/ })
    await trigger.scrollIntoViewIfNeeded()
    await trigger.click()

    const dialog = page.getByRole('dialog', { name: 'Appearance' })
    await expect(dialog).toBeVisible()
    const heading = dialog.getByRole('heading', { name: 'Appearance' })
    const close = dialog.getByRole('button', { name: 'Close appearance dialog' })
    const titleBox = await heading.boundingBox()
    const closeBox = await close.boundingBox()
    expect(titleBox!.x + titleBox!.width).toBeLessThanOrEqual(closeBox!.x)
    expect(await heading.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0)

    const layout = await dialog.evaluate((panel) => {
      const options = [...panel.querySelectorAll<HTMLElement>('[role="radio"]')]
      return {
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        panelOverflow: panel.scrollWidth - panel.clientWidth,
        optionOverflows: options.map((option) => option.scrollWidth - option.clientWidth),
        hasZeroMotion: options.every((option) => {
          const style = getComputedStyle(option)
          return style.transitionProperty === 'none' || style.transitionDuration.split(',').every((d) => parseFloat(d) === 0)
        }),
        selectedOutlineStyle: getComputedStyle(panel.querySelector('[role="radio"][aria-checked="true"]')!).outlineStyle,
      }
    })

    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.panelOverflow).toBeLessThanOrEqual(0)
    for (const overflow of layout.optionOverflows) {
      expect(overflow).toBeLessThanOrEqual(1)
    }
    expect(layout.hasZeroMotion).toBe(true)
    expect(layout.selectedOutlineStyle).not.toBe('none')

    for (const option of await dialog.getByRole('radio').all()) {
      await option.scrollIntoViewIfNeeded()
      await expect(option).toBeInViewport()
    }

    const dark = dialog.getByRole('radio', { name: 'Dark' })
    await dark.click()
    await close.click()
    await expect(dialog).toHaveCount(0)
    await trigger.click()
    await expect(dark).toBeFocused()
    await expect(dark).toBeInViewport({ ratio: 1 })
  })
})
