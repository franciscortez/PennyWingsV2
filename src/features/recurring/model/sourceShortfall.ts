import type { Account } from '@/features/accounts/model'
import { reportCurrency } from '@/shared/lib/currency'

export function sourceShortfall(account: Account | undefined, amount: number) {
  if (!account || !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(account.balance)) return null
  const short = Math.round(amount * 100) - Math.round(account.balance * 100)
  if (short <= 0) return null
  return `${account.name} is ${reportCurrency.format(short / 100)} short. Available balance: ${reportCurrency.format(account.balance)}.`
}
