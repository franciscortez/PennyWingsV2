import { expect, test, type Page } from '@playwright/test'
import { setupAuthenticatedMocks } from './helpers/authMock'
import { blockUnmockedBackend } from './helpers/modalFixtures'

type Row = Record<string, unknown>

const ownedCard = (overrides: Row = {}): Row => ({
  balance: 10000,
  card_name: 'Savings Vault',
  card_type: 'savings',
  color: '#1e3a8a',
  created_at: '2026-01-02T08:00:00Z',
  id: 'card-owned-1',
  is_active: true,
  is_hidden: false,
  last_four: '1234',
  status: 'active',
  text_color: '#ffffff',
  user_id: 'test-user-id',
  ...overrides,
})

const ownedWallet = (overrides: Row = {}): Row => ({
  account_identifier: '09123456789',
  balance: 5000,
  color: '#0052cc',
  created_at: '2026-01-01T08:00:00Z',
  id: 'wallet-owned-1',
  is_active: true,
  is_hidden: false,
  status: 'active',
  text_color: '#ffffff',
  user_id: 'test-user-id',
  wallet_name: 'GCash Main',
  wallet_type: 'gcash',
  ...overrides,
})

async function mockOwnedAccounts(page: Page, seed: { cards?: Row[]; wallets?: Row[] } = {}) {
  const tables: Record<string, Row[]> = {
    bank_cards: seed.cards ?? [ownedCard()],
    e_wallets: seed.wallets ?? [ownedWallet()],
  }
  const updates: { table: string; body: Row; query: string }[] = []

  for (const table of Object.keys(tables)) {
    await page.route(`**/rest/v1/${table}*`, async (route) => {
      const request = route.request()
      const url = new URL(request.url())

      if (request.method() === 'GET') {
        await route.fulfill({ json: tables[table].filter((row) => row.status === 'active' && row.is_active === true) })
        return
      }

      const body = request.postDataJSON() as Row
      const id = url.searchParams.get('id')?.replace('eq.', '')
      updates.push({ table, body, query: url.search })
      Object.assign(tables[table].find((row) => row.id === id) ?? {}, body)
      await route.fulfill({ status: 204 })
    })
  }

  return updates
}

const accountTotal = (page: Page) => page.locator('[data-account-total]')

const hideAccount = async (page: Page, name: string) => {
  await page.getByRole('button', { name: `Hide ${name}`, exact: true }).click()
  await page.getByRole('button', { name: 'Hide Account', exact: true }).click()
}

test.describe('Hide accounts', () => {
  test.beforeEach(async ({ page }) => {
    await blockUnmockedBackend(page)
    await setupAuthenticatedMocks(page)
  })

  test('cancelling the hide question keeps the account and sends no update', async ({ page }) => {
    const updates = await mockOwnedAccounts(page)

    await page.goto('/accounts')
    await page.getByRole('button', { name: 'Hide Savings Vault', exact: true }).click()
    await expect(page.getByRole('dialog')).toContainText('Hide account?')
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()

    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('article', { name: 'Savings Vault', exact: true })).toBeVisible()
    await expect(accountTotal(page)).toHaveText('₱15,000.00')
    expect(updates).toHaveLength(0)
  })

  test('hiding an owned account removes it from the Accounts total but not the Dashboard total, and unhide restores it', async ({ page }) => {
    const updates = await mockOwnedAccounts(page)

    await page.goto('/accounts')
    await expect(accountTotal(page)).toHaveText('₱15,000.00')
    await expect(page.getByRole('article', { name: 'Savings Vault', exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Hide Savings Vault', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('Hide account?')
    await expect(dialog).toContainText('Are you sure you want to hide "Savings Vault"?')
    await expect(dialog).toContainText('still counts toward your Dashboard net worth')
    await page.getByRole('button', { name: 'Hide Account', exact: true }).click()

    await expect(accountTotal(page)).toHaveText('₱5,000.00')
    await expect(page.getByRole('article', { name: 'Savings Vault', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Hidden accounts (1)', exact: true })).toBeVisible()
    expect(updates.find((update) => update.table === 'bank_cards')?.body).toMatchObject({ is_hidden: true })
    expect(updates.find((update) => update.table === 'bank_cards')?.query).toContain('id=eq.card-owned-1')

    await page.reload()
    await expect(accountTotal(page)).toHaveText('₱5,000.00')

    await page.goto('/dashboard')
    await expect(page.locator('[data-dashboard-balance]')).toHaveText('₱15,000.00')

    await page.goto('/accounts')
    await page.getByRole('button', { name: 'Hidden accounts (1)', exact: true }).click()
    await page.getByRole('button', { name: 'Unhide Savings Vault', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await expect(accountTotal(page)).toHaveText('₱15,000.00')
    await expect(page.getByRole('article', { name: 'Savings Vault', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Hidden accounts/ })).toHaveCount(0)
    expect(updates.filter((update) => update.table === 'bank_cards').at(-1)?.body).toMatchObject({ is_hidden: false })
  })

  test('hiding an owned wallet writes to e_wallets and lists it with owned and shared hidden accounts', async ({ page }) => {
    const updates = await mockOwnedAccounts(page)

    await page.goto('/accounts')
    await hideAccount(page, 'GCash Main')

    await expect(accountTotal(page)).toHaveText('₱10,000.00')
    expect(updates.find((update) => update.table === 'e_wallets')?.body).toMatchObject({ is_hidden: true })

    await page.getByRole('button', { name: 'Hidden accounts (1)', exact: true }).click()
    await expect(page.locator('#hidden-accounts').getByRole('article', { name: 'GCash Main', exact: true })).toBeVisible()
  })

  test('a failed hide keeps the account visible and shows an error', async ({ page }) => {
    await mockOwnedAccounts(page)
    await page.route('**/rest/v1/bank_cards*', async (route) => {
      if (route.request().method() === 'PATCH') {
        await route.fulfill({ status: 400, json: { code: 'P0001', message: 'Hide failed' } })
        return
      }
      await route.fallback()
    })

    await page.goto('/accounts')
    await hideAccount(page, 'Savings Vault')

    await expect(page.locator('.swal2-toast .swal2-error')).toBeVisible()
    await expect(page.getByRole('article', { name: 'Savings Vault', exact: true })).toBeVisible()
    await expect(accountTotal(page)).toHaveText('₱15,000.00')
  })

  test('the only cash account stays counted for the add-account guard while hidden', async ({ page }) => {
    await mockOwnedAccounts(page, {
      wallets: [ownedWallet(), ownedWallet({ id: 'cash-owned-1', wallet_name: 'Cash on Hand', wallet_type: 'cash', balance: 100, is_hidden: true, account_identifier: null })],
    })

    await page.goto('/accounts')
    await page.getByRole('main').getByRole('button', { name: 'Add account', exact: true }).click()
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Cash on Hand', exact: true })).toHaveCount(0)
  })

  test('the total card explains how many hidden accounts are excluded', async ({ page }) => {
    await mockOwnedAccounts(page, { cards: [ownedCard({ is_hidden: true })] })

    await page.goto('/accounts')
    await expect(page.getByText('1 hidden excluded · counted on Dashboard', { exact: true })).toBeVisible()
    await expect(accountTotal(page)).toHaveText('₱5,000.00')
  })

  test('hiding all accounts shows an all-hidden state instead of no accounts found', async ({ page }) => {
    await mockOwnedAccounts(page, { cards: [ownedCard({ is_hidden: true })], wallets: [] })

    await page.goto('/accounts')
    await expect(page.getByText('All accounts are hidden', { exact: true })).toBeVisible()
  })
})
