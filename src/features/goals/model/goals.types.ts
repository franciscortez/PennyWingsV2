import type { AccountKind } from '@/features/accounts/model'

export type GoalLinkedAccount = {
  balance: number
  color: string | null
  id: string
  kind: AccountKind
  name: string
}

export type Goal = {
  createdAt: string | null
  currentAmount: number
  daysLeft: number | null
  id: string
  linkedAccount: GoalLinkedAccount | null
  linkedCardId: string | null
  linkedWalletId: string | null
  name: string
  progress: number
  remainingAmount: number
  targetAmount: number
  targetDate: string | null
}

export type GoalFormValues = {
  currentAmount: number
  linkedCardId: string | null
  linkedWalletId: string | null
  name: string
  targetAmount: number
  targetDate: string | null
}
