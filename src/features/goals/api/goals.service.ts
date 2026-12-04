import { supabase } from '@/shared/api/supabase'
import { AppError } from '@/shared/lib/errors'
import type { Goal, GoalFormValues, GoalLinkedAccount } from '@/features/goals/model/goals.types'

type AccountRelationRow = {
  balance: number | string | null
  card_name?: string | null
  color: string | null
  id: string
  is_active?: boolean | null
  wallet_name?: string | null
  wallet_type?: string | null
}

type RawGoalRow = {
  created_at: string | null
  current_amount: number | string | null
  id: string
  linked_card?: AccountRelationRow | AccountRelationRow[] | null
  linked_card_id: string | null
  linked_wallet?: AccountRelationRow | AccountRelationRow[] | null
  linked_wallet_id: string | null
  name: string
  target_amount: number | string | null
  target_date: string | null
}

const toNumber = (value: unknown) => Number(value ?? 0)

const clampPercent = (value: number) => Math.min(100, Math.max(0, value))

const firstRelation = <T>(value: T | T[] | null | undefined) =>
  Array.isArray(value) ? (value[0] ?? null) : (value ?? null)

const getDaysLeft = (targetDate: string | null) => {
  if (!targetDate) {
    return null
  }

  const today = new Date()
  const target = new Date(`${targetDate}T00:00:00`)
  const msPerDay = 24 * 60 * 60 * 1000

  today.setHours(0, 0, 0, 0)

  return Math.ceil((target.getTime() - today.getTime()) / msPerDay)
}

const mapLinkedAccount = (
  relation: AccountRelationRow | AccountRelationRow[] | null | undefined,
  fallbackKind: 'card' | 'wallet',
): GoalLinkedAccount | null => {
  const account = firstRelation(relation)

  if (!account) {
    return null
  }

  const walletKind =
    account.wallet_type === 'cash'
      ? 'cash'
      : account.wallet_type === 'lent'
        ? 'lent'
        : 'wallet'

  return {
    balance: toNumber(account.balance),
    color: account.color,
    id: account.id,
    kind: fallbackKind === 'card' ? 'card' : walletKind,
    name: account.card_name ?? account.wallet_name ?? 'Linked account',
  }
}

const mapGoal = (goal: RawGoalRow): Goal => {
  const linkedAccount =
    mapLinkedAccount(goal.linked_card, 'card') ??
    mapLinkedAccount(goal.linked_wallet, 'wallet')
  const targetAmount = toNumber(goal.target_amount)
  const currentAmount = linkedAccount?.balance ?? toNumber(goal.current_amount)

  return {
    createdAt: goal.created_at,
    currentAmount,
    daysLeft: getDaysLeft(goal.target_date),
    id: goal.id,
    linkedAccount,
    linkedCardId: goal.linked_card_id,
    linkedWalletId: goal.linked_wallet_id,
    name: goal.name,
    progress:
      targetAmount > 0
        ? clampPercent(Math.round((currentAmount / targetAmount) * 100))
        : 0,
    remainingAmount: Math.max(0, targetAmount - currentAmount),
    targetAmount,
    targetDate: goal.target_date,
  }
}

export const fetchGoals = async (userId: string): Promise<Goal[]> => {
  const { data, error } = await supabase
    .from('goals')
    .select(
      `id, name, target_amount, current_amount, target_date, created_at,
      linked_card_id, linked_wallet_id,
      linked_card:bank_cards!goals_linked_card_id_fkey(id, card_name, balance, color, is_active),
      linked_wallet:e_wallets!goals_linked_wallet_id_fkey(id, wallet_name, wallet_type, balance, color, is_active)`,
    )
    .retry(false)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .overrideTypes<RawGoalRow[]>()

  if (error) throw AppError.from(error)
  return (data ?? []).map(mapGoal)
}

export const createGoal = async (userId: string, values: GoalFormValues) => {
  const { error } = await supabase.from('goals').insert({
    current_amount: values.currentAmount,
    linked_card_id: values.linkedCardId,
    linked_wallet_id: values.linkedWalletId,
    name: values.name,
    target_amount: values.targetAmount,
    target_date: values.targetDate,
    user_id: userId,
  })

  if (error) throw AppError.from(error)
}

export const updateGoal = async (
  userId: string,
  goalId: string,
  values: GoalFormValues,
) => {
  const { error } = await supabase
    .from('goals')
    .update({
      current_amount: values.currentAmount,
      linked_card_id: values.linkedCardId,
      linked_wallet_id: values.linkedWalletId,
      name: values.name,
      target_amount: values.targetAmount,
      target_date: values.targetDate,
      updated_at: new Date().toISOString(),
    })
    .eq('id', goalId)
    .eq('user_id', userId)

  if (error) throw AppError.from(error)
}

export const deleteGoal = async (userId: string, goalId: string) => {
  const { error } = await supabase
    .from('goals')
    .delete()
    .eq('id', goalId)
    .eq('user_id', userId)

  if (error) throw AppError.from(error)
}
