import { expect, type Locator, type Page } from '@playwright/test'

export const newTransactionOpener = (page: Page): Locator =>
  page.getByRole('button', { name: 'Quick add transaction', exact: true })

export async function continueToTransactionForm(page: Page): Promise<Locator> {
  const form = page.getByRole('dialog', { name: 'New Transaction', exact: true })
  await expect(form).toBeVisible()

  return form
}

/**
 * Opens the New Transaction form at any width. `dispatch` fires a synthetic
 * click so Playwright does not scroll the page to reach the opener, for specs
 * that measure the background position.
 */
export async function openNewTransactionForm(
  page: Page,
  { dispatch = false }: { dispatch?: boolean } = {},
): Promise<Locator> {
  const opener = newTransactionOpener(page)

  if (dispatch) {
    await opener.dispatchEvent('click')
  } else {
    await opener.click()
  }

  return continueToTransactionForm(page)
}
