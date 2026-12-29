import type { DebtType } from '@/features/debts/model/debts.types'

export const debtTypeLabels: Record<DebtType, string> = {
  bnpl: 'Buy Now Pay Later',
  credit_card: 'Credit Card',
  other: 'Other Liability',
  personal_loan: 'Personal Loan',
}
