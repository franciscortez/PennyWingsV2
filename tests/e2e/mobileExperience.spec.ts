import { expect, test, type Page } from '@playwright/test'
import { setupAuthenticatedMocks } from './helpers/authMock'
import { createDebtReportingFixture } from '../helpers/debtReportingFixture'
import { openNewTransactionForm } from './helpers/newTransaction'
import { openDebtAction } from './helpers/debtActions'

test.use({ viewport: { width: 390, height: 844 } })
test.beforeEach(async ({ page }) => { await setupAuthenticatedMocks(page) })

test('money entry groups thousands while preserving cents and cursor edits', async ({ page }, testInfo) => {
  await page.goto('/transactions')
  await openNewTransactionForm(page)
  const amount = page.getByRole('textbox', { name: 'Amount (PHP)' })
  await expect(amount).toHaveAttribute('inputmode', 'decimal')
  await amount.pressSequentially('22222.50')
  await expect(amount).toHaveValue('22,222.50')
  await amount.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 1))
  await amount.press('9')
  await expect(amount).toHaveValue('292,222.50')
  expect(await amount.evaluate((input: HTMLInputElement) => input.selectionStart)).toBe(2)
  await amount.fill('2,222,222.25')
  await expect(amount).toHaveValue('2,222,222.25')
  await page.screenshot({ path: testInfo.outputPath('grouped-money-input.png'), animations: 'disabled' })
  await amount.fill('')
  await expect(amount).toHaveValue('')
})

test('new debt submits the unformatted numeric amount', async ({ page }) => {
  await page.goto('/debts')
  await page.getByRole('button', { name: 'Add Debt' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add New Debt' })
  await dialog.getByLabel('Provider or Creditor Name').fill('Example provider')
  const amount = dialog.getByLabel('Total Amount (PHP)')
  await amount.pressSequentially('22222.50')
  await expect(amount).toHaveValue('22,222.50')
  const request = page.waitForRequest(request => request.url().includes('/rpc/create_debt_checked') && request.method() === 'POST')
  await dialog.getByRole('button', { name: 'Create Debt' }).click()
  expect((await request).postDataJSON()).toMatchObject({ p_original_amount: 22222.5 })
  await expect(dialog).not.toBeVisible()
})

test('transaction sheet is bottom attached, preserves input through a nested picker, and remains bounded in landscape', async ({ page }) => {
  await page.goto('/transactions')
  await openNewTransactionForm(page)
  const dialog = page.getByRole('dialog', { name: 'New Transaction' })
  await expect(dialog).toBeVisible()
  await expect.poll(async () => { const box = await dialog.boundingBox(); return Math.round(box!.y + box!.height) }).toBe(844)
  await dialog.getByPlaceholder('Short note...').fill('Keep this draft')
  const picker = dialog.getByRole('button', { name: /Cash.*No cash account/ })
  await picker.click()
  await expect(page.getByRole('dialog', { name: 'Pay with' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog.getByPlaceholder('Short note...')).toHaveValue('Keep this draft')
  for (const viewport of [{ width: 320, height: 568 }, { width: 667, height: 320 }]) {
    await page.setViewportSize(viewport)
    await expect.poll(async () => {
      const bounds = await dialog.boundingBox()
      return bounds!.y + bounds!.height
    }).toBeLessThanOrEqual(viewport.height + 1)
    const box = await dialog.boundingBox()
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1)
    await dialog.getByRole('button', { name: /^Save / }).scrollIntoViewIfNeeded()
    await expect(dialog.getByRole('button', { name: /^Save / })).toBeInViewport()
  }
})

test('secondary routes live in More and the active action is distinct from a page link', async ({ page }) => {
  await page.goto('/dashboard')
  const more = page.getByRole('link', { name: 'More', exact: true })
  await more.click()
  await page.locator('.more-page').getByRole('link', { name: /^Payments/ }).click()
  await expect(page).toHaveURL(/\/payments$/)
  await expect(more).toHaveAttribute('data-selected', 'true')
  await expect(more).toHaveAttribute('aria-current', 'location')
  await expect(more).not.toHaveAttribute('aria-expanded')
  await more.click()
  await expect(more).toHaveAttribute('aria-current', 'page')
  await page.getByText('Install on iPhone', { exact: true }).click()
  await expect(page.getByText(/Turn on Open as Web App/)).toBeVisible()
})

test('account summaries and filter rows wrap without horizontal scrolling', async ({ page }) => {
  for (const width of [320, 390, 440]) {
    await page.setViewportSize({ width, height: 844 })
    for (const route of ['accounts', 'transactions']) {
      await page.goto(`/${route}`)
      await expect(page.locator('main h1')).toBeVisible()
      const overflows = await page.locator('main').evaluate((main) => Array.from(main.querySelectorAll('*')).filter((element) => {
        const style = getComputedStyle(element)
        return ['auto', 'scroll'].includes(style.overflowX) && element.scrollWidth > element.clientWidth + 1
      }).map((element) => element.tagName))
      expect(overflows).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
  }
})

test('account creation is a content-height bottom sheet, not fullscreen', async ({ page }) => {
  await page.goto('/accounts')
  await page.getByRole('button', { name: 'Add account', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect.poll(async () => { const box = await dialog.boundingBox(); return Math.round(box!.y + box!.height) }).toBe(844)
  const box = await dialog.boundingBox()
  expect(box!.y).toBeGreaterThan(100)
  await expect(dialog.getByRole('button', { name: 'Continue' })).toBeInViewport()
})

test('report month and transaction filters survive tab switches; reselect keeps the URL', async ({ page }) => {
  await page.goto('/reports?month=2026-02&view=summary')
  const nav = page.getByRole('navigation', { name: 'Primary mobile navigation' })
  await nav.getByRole('link', { name: 'Activity' }).click()
  await page.getByRole('group', { name: 'Filter Type' }).getByRole('button', { name: 'expense', exact: true }).click()
  const activityUrl = page.url()
  await nav.getByRole('link', { name: 'Reports' }).click()
  await expect(page).toHaveURL(/month=2026-02&view=summary/)
  await nav.getByRole('link', { name: 'Activity' }).click()
  await expect(page).toHaveURL(activityUrl)
  await nav.getByRole('link', { name: 'Activity' }).click()
  await expect(page).toHaveURL(activityUrl)
})

test('warm offline notice retains the current form draft', async ({ page, context }) => {
  await page.goto('/transactions')
  await openNewTransactionForm(page)
  await page.getByPlaceholder('Short note...').fill('Still here')
  await context.setOffline(true)
  await expect(page.getByPlaceholder('Short note...')).toHaveValue('Still here')
  await expect(page.getByRole('dialog', { name: 'New Transaction' }).getByRole('status')).toContainText("You're offline")
  await page.getByRole('button', { name: /Close transaction/i }).click()
  await expect(page.getByRole('status')).toContainText("You're offline")
  await context.setOffline(false)
  await expect(page.getByRole('status')).toContainText('Connection detected')
  await page.getByRole('button', { name: 'Refresh records', exact: true }).click()
  await expect(page.getByRole('status')).toHaveCount(0)
})

test('password login restores the protected URL including filters', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page.locator('main h1')).toBeVisible()
  const stored = await page.evaluate(() => Object.entries(localStorage).find(([key]) => key.endsWith('-auth-token')))
  expect(stored).toBeDefined()
  await page.route('**/auth/v1/logout*', (route) => route.fulfill({ status: 204 }))
  await page.getByRole('link', { name: 'More', exact: true }).click()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await page.locator('.swal2-popup').getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  // Begin a fresh signed-out launch; the shared fixture's init script is neutralized.
  await page.addInitScript(() => { for (const key of Object.keys(localStorage)) if (key.endsWith('-auth-token')) localStorage.removeItem(key) })
  await page.goto('/transactions?type=expense&page=2')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByLabel('Email address', { exact: true }).fill('test@example.com')
  await page.getByLabel('Password', { exact: true }).fill('correct-password')
  await page.getByRole('button', { name: /sign in/i, exact: true }).click()
  await expect(page).toHaveURL(/\/transactions\?type=expense&page=2$/)
})

test('tab return and browser Back restore scroll; reselecting a tab returns to its top', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page.locator('main h1')).toBeVisible()
  await expect(page.getByLabel('Loading dashboard')).toHaveCount(0)
  const nav = page.getByRole('navigation', { name: 'Primary mobile navigation' })
  await page.evaluate(() => window.scrollTo({ top: 450, behavior: 'instant' }))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(450)
  await nav.getByRole('link', { name: 'Accounts', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'My Accounts', exact: true })).toBeVisible()
  await expect(page.getByLabel('Loading accounts')).toHaveCount(0)
  await page.locator('.route-enter').evaluate(async node => {
    await document.fonts.ready
    await Promise.all(node.getAnimations().map(animation => animation.finished))
  })
  const accountsOffset = await page.evaluate(() => Math.min(700, document.documentElement.scrollHeight - innerHeight))
  expect(accountsOffset).toBeGreaterThan(450)
  await page.evaluate(top => window.scrollTo({ top, behavior: 'instant' }), accountsOffset)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(accountsOffset)
  await nav.getByRole('link', { name: 'Home (Dashboard)' }).click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(450)
  await expect.poll(() => page.evaluate(() => {
    const history = JSON.parse(sessionStorage.getItem('pennywings:navigation') ?? '{}')
    return history.tabs?.['/accounts']?.y
  })).toBe(accountsOffset)
  await page.goBack()
  await expect(page).toHaveURL(/\/accounts$/)
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(accountsOffset)
  await nav.getByRole('link', { name: 'Accounts', exact: true }).click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

async function mockDebts(page: Page) {
  const fixture = createDebtReportingFixture()
  await page.route('**/rest/v1/**', async route => {
    const request = route.request()
    if (new URL(request.url()).pathname === '/rest/v1/profiles') return route.fallback()
    const reply = fixture.respond(request.method(), request.url(), request.postDataJSON() ?? {})
    await route.fulfill({ status: reply.status, headers: reply.headers, contentType: 'application/json', body: request.method() === 'HEAD' ? '' : JSON.stringify(reply.body) })
  })
}

test('debts filter bar fits iPhone widths without zoom-prone fields', async ({ page }) => {
  await mockDebts(page)
  await page.goto('/debts')
  const search = page.getByPlaceholder('Search debts...')
  const typeFilter = page.getByRole('radiogroup', { name: 'Filter by debt type' })
  const choices = typeFilter.getByRole('radio')
  await expect(choices).toHaveCount(5)
  await expect(search).toBeVisible()
  const tabs = page.getByRole('region', { name: 'Debts list' }).getByRole('button', { name: /^(Active|Settled|Archived)/ })
  await expect(tabs).toHaveCount(3)
  // Widest realistic badge: two-digit counts on every tab.
  await tabs.evaluateAll(buttons => buttons.forEach(button => { button.lastElementChild!.textContent = '88' }))
  for (const width of [320, 375, 390, 430]) {
    await page.setViewportSize({ width, height: 844 })
    for (const field of [search, ...await typeFilter.locator('label').all()]) {
      expect(await field.evaluate(element => parseFloat(getComputedStyle(element).fontSize)), `field font at ${width}`).toBeGreaterThanOrEqual(16)
    }
    const targets = await choices.evaluateAll(inputs => inputs.map(input => input.getBoundingClientRect().height))
    expect(Math.min(...targets), `debt type hit target at ${width}`).toBeGreaterThanOrEqual(44)
    const placeholderRoom = await search.evaluate((input: HTMLInputElement) => {
      const style = getComputedStyle(input)
      const ctx = document.createElement('canvas').getContext('2d')!
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      // Firefox reports an input's clientWidth without padding, so measure the border box.
      const content = input.getBoundingClientRect().width - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth) - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      return content - ctx.measureText(input.placeholder).width
    })
    expect(placeholderRoom, `search placeholder room at ${width}`).toBeGreaterThanOrEqual(0)
    const layout = await tabs.evaluateAll(buttons => {
      const pill = buttons[0].parentElement!
      const box = pill.getBoundingClientRect()
      return {
        pillOverflow: pill.scrollWidth - pill.clientWidth,
        outside: buttons.filter(button => { const r = button.getBoundingClientRect(); return r.left < box.left - 0.5 || r.right > box.right + 0.5 }).map(button => button.textContent),
        heights: buttons.map(button => button.getBoundingClientRect().height),
        pageWidth: document.documentElement.scrollWidth,
      }
    })
    expect(layout.pillOverflow, `pill overflow at ${width}`).toBeLessThanOrEqual(0)
    expect(layout.outside, `tabs outside pill at ${width}`).toEqual([])
    expect(Math.min(...layout.heights), `tab height at ${width}`).toBeGreaterThanOrEqual(44)
    expect(layout.pageWidth, `page width at ${width}`).toBe(width)
  }
})

test('debts filter bar keeps the type filter readable on tablet and desktop widths', async ({ page }) => {
  await mockDebts(page)
  await page.goto('/debts')
  const typeFilter = page.getByRole('radiogroup', { name: 'Filter by debt type' })
  await expect(typeFilter).toBeVisible()
  const card = typeFilter.getByRole('radio', { name: 'Credit Card' })
  await card.click()
  await expect(card).toBeChecked()
  await card.press('ArrowRight')
  await expect(typeFilter.getByRole('radio', { name: 'Personal Loan' })).toBeChecked()
  await expect(page).toHaveURL(/[?&]type=personal_loan(?:&|$)/)
  const tabs = page.getByRole('region', { name: 'Debts list' }).getByRole('button', { name: /^(Active|Settled|Archived)/ })
  for (const width of [640, 744, 768, 820, 1024, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    const measurements = await typeFilter.locator('label').evaluateAll(labels => labels.map(label => {
      const style = getComputedStyle(label)
      const ctx = document.createElement('canvas').getContext('2d')!
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      const content = label.getBoundingClientRect().width - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth) - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      const text = document.createRange()
      text.selectNodeContents(label.querySelector('span')!)
      return {
        room: content - ctx.measureText(label.textContent ?? '').width,
        lines: text.getClientRects().length,
        overflow: label.scrollWidth - label.clientWidth,
      }
    }))
    expect(measurements).toHaveLength(5)
    for (const measurement of measurements) {
      expect(measurement.room, `type filter text room at ${width}`).toBeGreaterThanOrEqual(0)
      expect(measurement.lines, `type filter lines at ${width}`).toBe(1)
      expect(measurement.overflow, `type filter overflow at ${width}`).toBe(0)
    }
    const heights = await tabs.evaluateAll(buttons => buttons.map(button => button.getBoundingClientRect().height))
    expect(Math.min(...heights), `minimum tab height at ${width}`).toBeGreaterThanOrEqual(44)
    expect(Math.max(...heights), `compact tab height at ${width}`).toBeLessThanOrEqual(48)
  }
})

// iOS Safari sizes a natively-styled date input as content-box (width + padding +
// border), so `w-full` overflows its shell by ~42px and the modal scrolls sideways.
// Desktop engines don't reproduce that rendering, so pin the styles that prevent it
// (verified in the iOS Simulator) plus containment in the field shell and modal body.
test('debt modal date fields stay inside the modal on iPhone', async ({ page }) => {
  await mockDebts(page)
  await page.goto('/debts')
  const row = page.getByRole('row', { name: 'Debt: Atome' })
  await expect(row).toBeVisible()
  const flows: { name: string; open: () => Promise<unknown> }[] = [
    { name: 'Pay', open: () => openDebtAction(row, 'Pay') },
    { name: 'Add Debt', open: () => page.getByRole('button', { name: 'Add Debt' }).click() },
    { name: 'Add purchase', open: () => openDebtAction(row, 'Add purchase') },
  ]
  for (const flow of flows) {
    await flow.open()
    const dialog = page.getByRole('dialog')
    const date = dialog.locator('input[type="date"]').first()
    await expect(date, `${flow.name} date field`).toBeVisible()
    const geometry = await date.evaluate(input => {
      const style = getComputedStyle(input)
      const width = (element: Element) => element.getBoundingClientRect().width
      const body = input.closest('.modal-body')!
      return {
        appearance: style.appearance || style.webkitAppearance,
        minWidth: style.minWidth,
        inputWidth: width(input),
        shellWidth: width(input.parentElement!),
        bodyOverflow: body.scrollWidth - body.clientWidth,
      }
    })
    expect(geometry.appearance, `${flow.name} date appearance`).toBe('none')
    expect(geometry.minWidth, `${flow.name} date min-width`).toBe('0px')
    expect(Math.abs(geometry.inputWidth - geometry.shellWidth), `${flow.name} date vs shell`).toBeLessThanOrEqual(1)
    expect(geometry.bodyOverflow, `${flow.name} modal body sideways scroll`).toBeLessThanOrEqual(0)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
  }
})
