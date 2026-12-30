import { expect, test, type Locator, type Page } from '@playwright/test'
import { setupAuthenticatedMocks } from './helpers/authMock'
import { createDebtReportingFixture } from '../helpers/debtReportingFixture'

// Apple's minimum comfortable touch target, with sub-pixel tolerance for layout rounding.
const MIN_TARGET = 44
const TOLERANCE = 0.5

test.use({ viewport: { width: 390, height: 844 } })

async function expectTarget(target: Locator, name: string) {
  const box = await target.boundingBox()
  expect(box, `${name} is rendered`).not.toBeNull()
  expect(box!.width, `${name} width`).toBeGreaterThanOrEqual(MIN_TARGET - TOLERANCE)
  expect(box!.height, `${name} height`).toBeGreaterThanOrEqual(MIN_TARGET - TOLERANCE)
}

async function mockDebts(page: Page) {
  const fixture = createDebtReportingFixture()
  await page.route('**/rest/v1/**', async route => {
    const request = route.request()
    if (new URL(request.url()).pathname === '/rest/v1/profiles') return route.fallback()
    const reply = fixture.respond(request.method(), request.url(), request.postDataJSON() ?? {})
    await route.fulfill({ status: reply.status, headers: reply.headers, contentType: 'application/json', body: request.method() === 'HEAD' ? '' : JSON.stringify(reply.body) })
  })
}

test('debt row actions meet 44px tap targets', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  await mockDebts(page)
  await page.goto('/debts')
  await page.evaluate(() => document.fonts.ready)
  const row = page.getByRole('row', { name: 'Debt: Atome' })
  await expect(row).toBeVisible()
  const trigger = row.getByRole('button', { name: 'Actions for Atome' })
  await expectTarget(trigger, 'Debt actions')
  if (await row.getByTitle('Add purchase').isVisible()) {
    await expectTarget(row.getByTitle('Add purchase'), 'Add purchase')
    await expectTarget(row.getByTitle('Activity history'), 'Activity history')
  }

  await trigger.click()
  const menu = trigger.locator('xpath=following-sibling::*[1]')
  await expect(menu).toBeVisible()
  const { triggerBounds, menuBounds } = await trigger.evaluate(button => ({
    triggerBounds: button.getBoundingClientRect().toJSON(),
    menuBounds: button.nextElementSibling!.getBoundingClientRect().toJSON(),
  }))
  expect(menuBounds.top >= triggerBounds.bottom - TOLERANCE ||
    menuBounds.bottom <= triggerBounds.top + TOLERANCE).toBe(true)
  const items = menu.getByRole('menuitem')
  expect(await items.count()).toBeGreaterThan(0)
  for (const item of await items.all()) {
    await expectTarget(item, 'Debt menu item')
  }
})

test('debt actions stay between the mobile header and dock in landscape', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 320 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await setupAuthenticatedMocks(page)
  await mockDebts(page)
  await page.goto('/payments?view=debts')
  const trigger = page.getByRole('button', { name: 'Actions for Atome' })
  await expect(trigger).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await trigger.evaluate(button => button.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await trigger.click()
  const menu = page.getByRole('menu', { name: 'Debt actions' })
  await expect(menu).toBeVisible()
  const header = await page.locator('.mobile-app-header').boundingBox()
  const dock = await page.locator('.mobile-navigation-shell').boundingBox()
  const bounds = await menu.boundingBox()
  expect(bounds!.y).toBeGreaterThanOrEqual(header!.y + header!.height)
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(dock!.y)
  const edit = menu.getByRole('menuitem', { name: 'Edit' })
  await expect(edit).toBeFocused()
  await edit.click({ trial: true })
})

test('debt row menu is operable from the keyboard', async ({ page }) => {
  await setupAuthenticatedMocks(page)
  await mockDebts(page)
  await page.goto('/debts')
  const row = page.getByRole('row', { name: 'Debt: Atome' })
  const trigger = row.getByRole('button', { name: 'Actions for Atome' })
  await expect(trigger).toBeVisible()

  await trigger.focus()
  await page.keyboard.press('Enter')
  const items = page.getByRole('menu', { name: 'Debt actions' }).getByRole('menuitem')
  await expect(items.first()).toBeFocused()

  await page.keyboard.press('ArrowDown')
  await expect(items.nth(1)).toBeFocused()
  await page.keyboard.press('Home')
  await expect(items.first()).toBeFocused()
  await page.keyboard.press('End')
  await expect(items.last()).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(trigger).toBeFocused()

  await trigger.click()
  await expect(page.getByRole('menu')).toBeVisible()
  await page.mouse.click(2, 2)
  await expect(page.getByRole('menu')).toHaveCount(0)
})

test('login password controls meet 44px tap targets without shifting layout', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/login')
  const password = page.getByLabel('Password', { exact: true })
  await expect(password).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const toggle = page.getByRole('button', { name: 'Show password' })
  await expectTarget(toggle, 'Show password')
  const forgot = page.getByRole('link', { name: 'Forgot password?' })
  expect((await forgot.boundingBox())!.height, 'Forgot password height').toBeGreaterThanOrEqual(MIN_TARGET - TOLERANCE)
  // Its hit area must not reach into the password field below it.
  expect((await forgot.boundingBox())!.y + (await forgot.boundingBox())!.height, 'Forgot password hit area bottom').toBeLessThanOrEqual((await password.boundingBox())!.y + TOLERANCE)

  // The label row keeps its compact text height; only the hit area grows.
  const labelRow = page.locator(`label[for="${await password.getAttribute('id')}"]`).locator('..')
  expect((await labelRow.boundingBox())!.height, 'label row height').toBeLessThanOrEqual(24 + TOLERANCE)

  // The toggle stays inside the field and clear of the typed text.
  const geometry = await password.evaluate(input => {
    const style = getComputedStyle(input)
    const field = input.getBoundingClientRect()
    const button = input.parentElement!.querySelector('button')!.getBoundingClientRect()
    return { textRight: field.right - parseFloat(style.paddingRight), fieldTop: field.top, fieldBottom: field.bottom, fieldRight: field.right, button }
  })
  expect(geometry.button.left).toBeGreaterThanOrEqual(geometry.textRight)
  expect(geometry.button.right).toBeLessThanOrEqual(geometry.fieldRight)
  expect(geometry.button.top).toBeGreaterThanOrEqual(geometry.fieldTop)
  expect(geometry.button.bottom).toBeLessThanOrEqual(geometry.fieldBottom)
})
