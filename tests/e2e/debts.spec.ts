import { expect, test, type Locator } from '@playwright/test'
import { setupAuthenticatedMocks } from './helpers/authMock'
import { pickSource } from './helpers/paymentPicker'
import { createDebtReportingFixture } from '../helpers/debtReportingFixture'
import { openDebtAction } from './helpers/debtActions'

const distanceFromViewportBottom = (dialog: Locator) => dialog.evaluate((popup) => {
  const viewport = window.visualViewport
  const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight
  return Math.abs(bottom - popup.getBoundingClientRect().bottom)
})

test.describe('Debts Page & Workflows', () => {
  test.beforeEach(async ({ page }) => {
    await setupAuthenticatedMocks(page)
  })

  test.describe('financial date for travelers', () => {
    test.use({ timezoneId: 'America/Los_Angeles' })

    test('updates both the row and summary at Manila midnight without reloading', async ({ page }) => {
      await page.clock.install({ time: new Date('2026-10-31T15:59:00Z') })
      await page.goto('/debts')
      const row = page.getByRole('row', { name: 'Debt: Atome' })
      const summary = page.getByRole('region', { name: 'Debt summary metrics' })
      const expectBalances = async () => {
        for (const name of ['Total Outstanding', 'Total Settled']) {
          const metric = summary.getByRole('heading', { name }).locator('..')
          await expect(metric.getByText('₱2,500.00', { exact: true })).toBeVisible()
        }
        await expect(summary.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')
      }
      await expect(row.getByText('Due today')).toBeVisible()
      await expect(summary.getByText('1 Due Soon')).toBeVisible()
      await expectBalances()

      await page.clock.fastForward(60_000)
      await expect(row.getByText('Overdue by 1 day')).toBeVisible()
      await expect(summary.getByText('1 Overdue')).toBeVisible()
      await expect(summary.getByText(/Due Soon/)).toHaveCount(0)
      await expectBalances()
    })
  })

  test('opens the debt summary and list through Payments in the desktop sidebar', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name.startsWith('Mobile'),
      'Desktop navigation uses desktop browser projects.',
    )

    await page.goto('/dashboard')
    const nav = page.getByRole('navigation', { name: 'Primary desktop navigation' })
    const paymentsLink = nav.getByRole('link', { name: 'Payments', exact: true })
    await paymentsLink.click()
    await page.getByRole('radio', { name: 'Debts' }).click()

    await expect(page).toHaveURL('/payments?view=debts')
    await expect(paymentsLink).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('heading', { level: 1, name: 'Payments' })).toBeVisible()

    // Summary cards visible
    await expect(page.getByText('Total Outstanding')).toBeVisible()
    await expect(page.getByText('Payment Urgency')).toBeVisible()
    await expect(page.getByText('Total Settled')).toBeVisible()

    // Debt card visible
    await expect(page.getByText('Atome')).toBeVisible()
    await expect(page.getByText('Buy Now Pay Later')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Pay' })).toBeVisible()
  })

  test('opens and submits Add Debt modal', async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name.startsWith('Mobile'),
      'Desktop interactions use desktop browser projects.',
    )

    await page.goto('/debts')
    await page.getByRole('button', { name: 'Add Debt' }).click()

    const dialog = page.getByRole('dialog', { name: 'Add New Debt' })
    await expect(dialog).toBeVisible()

    // Fill form
    await dialog.getByLabel('Provider or Creditor Name').fill('Billease')
    await dialog.getByLabel('Total Amount (PHP)').fill('4500')
    await dialog.getByRole('button', { name: 'Create Debt' }).click()

    // Verify modal closes
    await expect(dialog).not.toBeVisible()
  })

  test('opens and completes Pay Debt modal flow', async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name.startsWith('Mobile'),
      'Desktop interactions use desktop browser projects.',
    )

    await page.goto('/debts')
    await page.getByRole('button', { name: 'Pay' }).first().click()

    const dialog = page.getByRole('dialog', { name: /Repay/i })
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Remaining Balance')

    // The source account opens its own modal; the repay form steps aside.
    await pickSource(page, dialog, 'Source Account', 'Bank Card', 'BDO Debit')
    await expect(dialog.getByRole('button', { name: /Source Account/ })).toContainText('BDO Debit')

    // Confirm repayment
    const confirmBtn = dialog.getByRole('button', { name: 'Confirm Repayment' })
    await expect(confirmBtn).not.toBeDisabled()
    await confirmBtn.click()

    await expect(dialog).not.toBeVisible()
  })

  test('shows repayments in transactions and dashboard spending and removes reversals', async ({ page }, testInfo) => {
    test.setTimeout(60_000)
    const fixture = createDebtReportingFixture()
    // Overrides only this test's REST traffic. Auth still uses the shared mocks.
    await page.route('**/rest/v1/**', async route => {
      const request = route.request()
      // The authenticated profile is supplied by setupAuthenticatedMocks.
      if (new URL(request.url()).pathname === '/rest/v1/profiles') return route.fallback()
      const reply = fixture.respond(request.method(), request.url(), request.postDataJSON() ?? {})
      await route.fulfill({
        status: reply.status,
        headers: reply.headers,
        contentType: 'application/json',
        body: request.method() === 'HEAD' ? '' : JSON.stringify(reply.body),
      })
    })
    const navigation = page.getByRole('navigation', {
      name: testInfo.project.name.startsWith('Mobile') ? 'Primary mobile navigation' : 'Primary desktop navigation',
    })
    const isMobileProject = testInfo.project.name.startsWith('Mobile')
    const navigate = async (path: string) => {
      // Client navigation preserves TanStack caches, so missing invalidation is observable.
      if (path === '/debts') {
        if (isMobileProject) await navigation.locator('a[href="/more"]').click()
        const menu = isMobileProject ? page.locator('.more-page') : navigation
        await menu.getByRole('link', { name: /^Payments/ }).click()
        await page.getByRole('radio', { name: 'Debts' }).click()
        await expect(page).toHaveURL('/payments?view=debts')
        return
      }
      await navigation.locator(`a[href="${path}"]`).click()
      await expect(page).toHaveURL(new RegExp(`${path}$`))
    }
    const assertDashboard = async (balance: string, goalProgress: number, expenses: string, savingsRate: number, entryCount: number) => {
      await expect(page.locator('[data-dashboard-balance]')).toHaveText(balance)
      const overview = page.getByRole('region', { name: 'Financial overview' })
      await expect(overview.getByText('Monthly Expenses').locator('..').locator('..').locator('p').last()).toHaveText(expenses)
      await expect(overview).toContainText(`${savingsRate}%`)
      await expect(page.getByRole('progressbar', { name: 'Budget Status' })).toHaveAttribute('aria-valuenow', '10')
      await expect(page.getByRole('progressbar', { name: 'Savings Goals' })).toHaveAttribute('aria-valuenow', String(goalProgress))
      await expect(page.getByRole('region', { name: 'Account summary' }).getByRole('article').filter({ hasText: 'Latest Entries' }).locator('p')).toHaveText(String(entryCount))
      const calendar = page.locator('.dashboard-calendar')
      await expect(calendar).toContainText(`${expenses} this month`)
      await calendar.getByRole('button', { name: /across/ }).click()
      if (entryCount > 2) {
        await expect(calendar).toContainText('Debt repayment: Atome')
        await expect(calendar).toContainText('Debt Repayment')
      } else {
        await expect(calendar).not.toContainText('Debt repayment: Atome')
      }
    }
    const assertTransactions = async (repaymentCount = 0) => {
      const ledger = page.getByRole('region', { name: 'Transactions', exact: true })
      await expect(ledger.getByRole('button', { name: /^Edit transaction / })).toHaveCount(2)
      await expect(ledger.getByText('Ordinary groceries', { exact: true }).filter({ visible: true })).toBeVisible()
      await expect(ledger.getByRole('link', { name: 'Manage in Debts', exact: true })).toHaveCount(repaymentCount)
      await expect(ledger.getByText(/^Debt repayment: Atome/).filter({ visible: true })).toHaveCount(repaymentCount)
    }
    const repay = async (amount: string) => {
      await openDebtAction(page.getByRole('row', { name: 'Debt: Atome' }), 'Pay')
      const dialog = page.getByRole('dialog', { name: /Repay/i })
      await dialog.getByLabel('Payment Amount (PHP)').fill(amount)
      await dialog.getByLabel('Payment Date').fill(fixture.date)
      await dialog.getByLabel('Note or Reference (Optional)').fill('Separate debt installment')
      await pickSource(page, dialog, 'Source Account', 'Bank Card', 'BDO Debit')
      await dialog.getByRole('button', { name: 'Confirm Repayment' }).click()
      await expect(dialog).toBeHidden()
    }

    await page.goto('/dashboard')
    await assertDashboard('₱5,000.00', 50, '₱100', 95, 2)
    await navigate('/transactions')
    await assertTransactions()
    await navigate('/debts')
    await repay('1000')
    await openDebtAction(page.getByRole('row', { name: 'Debt: Atome' }), 'History')
    let history = page.getByRole('dialog', { name: 'Activity: Atome' })
    await expect(history).toContainText('-₱1,000.00')
    await expect(history).toContainText('Separate debt installment')
    await history.getByRole('button', { name: 'Close', exact: true }).click()
    await navigate('/dashboard')
    await assertDashboard('₱4,000.00', 40, '₱1,100', 45, 3)
    await navigate('/transactions')
    await assertTransactions(1)
    await page.reload()
    await assertTransactions(1)

    await navigate('/debts')
    await repay('2000')
    await page.getByRole('button', { name: /Settled/ }).click()
    const table = page.getByRole('table', { name: 'Debts' })
    const debtRow = table.getByRole('row').filter({ hasText: 'Atome' })
    await expect(debtRow).toBeVisible()
    const actions = debtRow.getByRole('button', { name: 'Actions for Atome' })
    await actions.click()
    await expect(debtRow.getByRole('menuitem', { name: 'Delete debt' })).toHaveCount(0)
    await debtRow.getByRole('menuitem', { name: 'Archive' }).click()
    const archiveConfirmation = page.getByRole('dialog', { name: 'Archive debt?' })
    await expect(archiveConfirmation).toBeVisible()
    if (isMobileProject) await expect.poll(() => distanceFromViewportBottom(archiveConfirmation)).toBeLessThan(16)
    await archiveConfirmation.getByRole('button', { name: 'Archive debt' }).click()
    const archived = page.getByRole('button', { name: /^Archived/ })
    await expect(archived).toHaveText('Archived1')
    await archived.click()
    await actions.press('ArrowDown')
    await page.keyboard.press('End')
    await expect(debtRow.getByRole('menuitem', { name: 'Delete debt' })).toBeFocused()
    await page.keyboard.press('Enter')
    const confirmation = page.getByRole('dialog', { name: 'Delete debt?' })
    await expect(confirmation).toContainText('Atome')
    if (isMobileProject) {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
    }
    await confirmation.getByRole('button', { name: 'Cancel' }).click()
    await expect(debtRow).toBeVisible()
    await actions.click()
    await debtRow.getByRole('menuitem', { name: 'Delete debt' }).click()
    await confirmation.getByRole('button', { name: 'Delete debt' }).click()
    await expect(archived).toHaveText('Archived0')
    const deletionToast = page.getByText('Debt deleted from Debts.')
    await expect(deletionToast).toBeVisible()
    if (isMobileProject) expect((await deletionToast.boundingBox())?.y).toBeLessThan(80)
    await page.reload()
    await archived.click()
    await expect(page.getByRole('heading', { name: 'No archived debts' })).toBeVisible()
    await navigate('/dashboard')
    await assertDashboard('₱2,000.00', 20, '₱3,100', -55, 4)
    await navigate('/transactions')
    await assertTransactions(2)

    const finalExpense = page.getByRole('region', { name: 'Transactions', exact: true })
      .locator('tr, article').filter({ hasText: '2,000.00' }).filter({ hasText: 'Debt repayment: Atome' })
    await finalExpense.getByRole('link', { name: 'Manage in Debts' }).click()
    history = page.getByRole('dialog', { name: 'Activity: Atome' })
    const finalPayment = history.getByRole('listitem').filter({ hasText: '-₱2,000.00' })
    await expect(finalPayment).toHaveAttribute('aria-current', 'true')
    await finalPayment.getByRole('button', { name: 'Reverse', exact: true }).click()
    await finalPayment.getByRole('button', { name: 'Confirm Reversal' }).click()
    await expect(finalPayment).toContainText('Reversed')
    await history.getByRole('button', { name: 'Close', exact: true }).click()
    await page.getByRole('button', { name: /Active/ }).click()
    const reopened = page.getByRole('row', { name: 'Debt: Atome' })
    await expect(reopened).toContainText('₱2,000.00')
    await navigate('/dashboard')
    await assertDashboard('₱4,000.00', 40, '₱1,100', 45, 3)
    await page.reload()
    await assertDashboard('₱4,000.00', 40, '₱1,100', 45, 3)
    await navigate('/transactions')
    await assertTransactions(1)
    expect(fixture.unexpectedRequests).toEqual([])
    expect(fixture.rpcCalls.map(call => call.name)).toEqual([
      'pay_debt_checked', 'pay_debt_checked', 'archive_debt_checked', 'remove_debt_checked', 'reverse_debt_payment_checked',
    ])
  })

  test('filters archived debt rows and keeps a row visible when deletion is rejected', async ({ page }, testInfo) => {
    const fixture = createDebtReportingFixture()
    await page.route('**/rest/v1/debts?*', async (route) => {
      const base = (fixture.respond('GET', route.request().url()).body as object[])[0]
      await route.fulfill({ json: [
        { ...base, status: 'archived', outstanding_amount: 0, provider_name: 'Paid provider' },
        { ...base, id: 'debt-2', status: 'archived', debt_type: 'credit_card', provider_name: 'Owing provider' },
      ] })
    })
    await page.route('**/rest/v1/rpc/remove_debt_checked', route => route.fulfill({
      status: 400,
      json: { code: '22023', message: 'Only your fully settled archived debts can be deleted.' },
    }))
    await page.goto('/debts')
    await page.getByRole('button', { name: /^Archived/ }).click()
    const owing = page.getByRole('row', { name: 'Debt: Owing provider' })
    await owing.getByRole('button', { name: 'Actions for Owing provider' }).click()
    await expect(owing.getByRole('menuitem', { name: 'Delete debt' })).toHaveCount(0)
    await page.keyboard.press('Escape')

    const types = page.getByRole('radiogroup', { name: 'Filter by debt type' })
    await types.getByRole('radio', { name: 'Credit Card' }).click()
    await expect(types.getByRole('radio', { name: 'Credit Card' })).toBeChecked()
    await expect(page).toHaveURL(/[?&]type=credit_card(?:&|$)/)
    const paid = page.getByRole('row', { name: 'Debt: Paid provider' })
    await expect(paid).toHaveCount(0)
    await expect(owing).toBeVisible()
    await types.getByRole('radio', { name: 'All Types' }).click()
    await expect(types.getByRole('radio', { name: 'All Types' })).toBeChecked()
    await expect(page).not.toHaveURL(/[?&]type=/)
    await page.getByRole('searchbox', { name: 'Search debts' }).fill('Paid provider')
    await expect(owing).toHaveCount(0)
    await paid.getByRole('button', { name: 'Actions for Paid provider' }).click()
    await paid.getByRole('menuitem', { name: 'Delete debt' }).click()
    const confirmation = page.getByRole('dialog', { name: 'Delete debt?' })
    await expect(confirmation).toBeVisible()
    const isMobile = testInfo.project.name.startsWith('Mobile')
    if (isMobile) {
      await expect.poll(() => distanceFromViewportBottom(confirmation)).toBeLessThan(16)
    }
    await confirmation.getByRole('button', { name: 'Delete debt' }).click()
    const error = page.getByText(/Unable to delete|Only your fully settled/)
    await expect(error).toBeVisible()
    if (isMobile) await expect.poll(async () => (await error.boundingBox())?.y ?? Infinity).toBeLessThan(80)
    await expect(paid).toBeVisible()
    await expect(page.getByRole('button', { name: /^Archived/ })).toHaveText('Archived2')
  })

  test('opens the exact older repayment for a same-name debt outside the list', async ({ page }) => {
    const fixture = createDebtReportingFixture()
    const rest = 'http://127.0.0.1:54321/rest/v1/'
    fixture.respond('POST', `${rest}rpc/pay_debt_checked`, {
      p_debt_id: 'debt-1', p_card_id: 'card-1', p_payment_method: 'card', p_amount: 3000, p_note: 'Recent installment',
    })
    const [debt] = fixture.respond('GET', `${rest}debts`).body as object[]
    const [payment] = fixture.respond('GET', `${rest}debt_payments`).body as object[]
    const [expense] = fixture.respond('GET', `${rest}transactions`).body as object[]
    const olderDebt = { ...debt, id: 'older-debt', status: 'archived', removed_at: `${fixture.date}T00:00:00Z` }
    const olderPayment = { ...payment, id: 'older-payment', debt_id: olderDebt.id, amount: 750, note: 'Older installment' }
    const olderExpense = {
      ...expense, id: 'older-expense', debt_payment_id: olderPayment.id, amount: 750, description: 'Debt repayment: Atome — Older installment',
    }

    await page.route('**/rest/v1/**', async (route) => {
      const request = route.request()
      const resource = new URL(request.url())
      if (resource.pathname.endsWith('/profiles')) return route.fallback()
      const reply = fixture.respond(request.method(), request.url())
      const id = resource.searchParams.get('id')
      const debtId = resource.searchParams.get('debt_id')
      if (resource.pathname.endsWith('/debts') && id === 'eq.older-debt') reply.body = [olderDebt]
      if (resource.pathname.endsWith('/debt_payments')) {
        if (id === 'eq.older-payment' || debtId === 'eq.older-debt') reply.body = [olderPayment]
        if (id === 'eq.reversed-payment') reply.body = [{ ...olderPayment, id: 'reversed-payment', status: 'reversed' }]
      }
      if (resource.pathname.endsWith('/transactions') && Array.isArray(reply.body)) reply.body.push(olderExpense)
      await route.fulfill({
        status: reply.status,
        headers: reply.headers,
        contentType: 'application/json',
        body: request.method() === 'HEAD' ? '' : JSON.stringify(reply.body),
      })
    })

    await page.goto('/transactions')
    const olderEntry = page.locator('tr, article').filter({ hasText: 'Debt repayment: Atome — Older installment' })
    await olderEntry.getByRole('link', { name: 'Manage in Debts' }).click()
    const history = page.getByRole('dialog', { name: 'Activity: Atome' })
    await expect(history.getByRole('listitem').filter({ hasText: 'Older installment' })).toHaveAttribute('aria-current', 'true')
    await expect(history).not.toContainText('Recent installment')
    await history.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(page).toHaveURL('/payments?view=debts')

    await page.goto('/debts?repayment=reversed-payment')
    await expect(page.getByRole('status').filter({ hasText: 'This repayment is unavailable.' })).toBeVisible()
    await expect(history).toHaveCount(0)
  })

  test('adds a purchase to an existing provider and shows the new balance preview', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name.startsWith('Mobile'),
      'Desktop interactions use desktop browser projects.',
    )

    await page.goto('/debts')
    await page.getByRole('button', { name: 'Add purchase for Atome', exact: true }).click()

    const dialog = page.getByRole('dialog', { name: /Add Purchase: Atome/i })
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('₱2,500.00')

    await dialog.getByLabel('Purchase Amount (PHP)').fill('50')
    await expect(dialog).toContainText('₱2,550.00')

    await dialog.getByRole('button', { name: 'Add Purchase', exact: true }).click()
    await expect(dialog).not.toBeVisible()
  })

  test('shows purchases in the activity history', async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name.startsWith('Mobile'),
      'Desktop interactions use desktop browser projects.',
    )

    await page.goto('/debts')
    await page.getByRole('button', { name: 'History for Atome', exact: true }).click()

    const dialog = page.getByRole('dialog', { name: /Activity: Atome/i })
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('+₱2,000.00')
    await expect(dialog).toContainText('+₱3,000.00')
  })

  test('opens Debts in Payments through More and keeps More selected', async ({ page }, testInfo) => {
    test.skip(
      !testInfo.project.name.startsWith('Mobile'),
      'Mobile navigation uses mobile browser projects.',
    )

    await page.goto('/dashboard')
    const dock = page.getByRole('navigation', { name: 'Primary mobile navigation' })
    const more = dock.getByRole('link', { name: 'More', exact: true })
    await more.click()
    await page.locator('.more-page').getByRole('link', { name: /^Payments/ }).click()
    await page.getByRole('radio', { name: 'Debts' }).click()

    await expect(page).toHaveURL('/payments?view=debts')
    await expect(page.getByRole('heading', { level: 1, name: 'Payments' })).toBeVisible()
    await expect(more).toHaveAttribute('aria-current', 'location')

    await dock.getByRole('link', { name: 'More', exact: true }).click()
    await expect(
      page.locator('.more-page').getByRole('link', { name: /Payments.*Debts.*recurring/i }),
    ).toHaveCount(1)
  })
})
