import { expect, type Locator } from '@playwright/test'

export async function openDebtAction(row: Locator, name: string) {
  await expect(row).toBeVisible()
  const directName = name === 'Add purchase' ? /^Add purchase for / : name === 'History' ? /^History for / : name
  const direct = row.getByRole('button', { name: directName, exact: true })
  if (await direct.isVisible()) {
    await direct.click()
    return direct
  }

  const menuTrigger = row.getByRole('button', { name: /^Actions for / })
  await menuTrigger.click()
  await row.getByRole('menuitem', { name, exact: true }).click()
  return menuTrigger
}
