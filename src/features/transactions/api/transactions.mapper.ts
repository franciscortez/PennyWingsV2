import type { Tables } from '@/shared/api/database.types'
import type { TransactionCategory } from '@/features/categories/model'
import type {
  PaymentMethod,
  Transaction,
  TransactionAccountRelation,
  TransactionFormValues,
  TransactionMutationValues,
  TransactionType,
} from '@/features/transactions/model/transactions.types'

type AccountRelationRow = {
  card_name?: string | null
  color?: string | null
  wallet_name?: string | null
  wallet_type?: string | null
}

export type RawTransactionRow = {
  amount: Tables<'transactions'>['amount']
  card?: AccountRelationRow | AccountRelationRow[] | null
  card_id: string | null
  category?: TransactionCategory | TransactionCategory[] | null
  category_id: string | null
  created_at?: string | null
  created_by: string | null
  description: string | null
  debt_payment_id?: string | null
  fee_amount?: number | null
  id: string
  payment_method: PaymentMethod
  to_card?: AccountRelationRow | AccountRelationRow[] | null
  to_card_id: string | null
  to_wallet?: AccountRelationRow | AccountRelationRow[] | null
  to_wallet_id: string | null
  transaction_date: string
  type: TransactionType
  user_id: string
  wallet?: AccountRelationRow | AccountRelationRow[] | null
  wallet_id: string | null
}

const firstRelation = <T>(value: T | T[] | null | undefined) =>
  Array.isArray(value) ? (value[0] ?? null) : (value ?? null)

const mapAccountRelation = (
  relation: AccountRelationRow | AccountRelationRow[] | null | undefined,
): TransactionAccountRelation | null => {
  const account = firstRelation(relation)

  if (!account) {
    return null
  }

  return {
    color: account.color ?? null,
    name: account.card_name ?? account.wallet_name ?? null,
    walletType: account.wallet_type ?? null,
  }
}

const mapCategory = (
  category: TransactionCategory | TransactionCategory[] | null | undefined,
) => firstRelation(category)

export const mapTransaction = (transaction: RawTransactionRow): Transaction => ({
  amount: Number(transaction.amount ?? 0),
  card: mapAccountRelation(transaction.card),
  card_id: transaction.card_id,
  category: mapCategory(transaction.category),
  category_id: transaction.category_id,
  created_at: transaction.created_at,
  created_by: transaction.created_by,
  description: transaction.description,
  debt_payment_id: transaction.debt_payment_id ?? null,
  fee_amount: Number(transaction.fee_amount ?? 0),
  id: transaction.id,
  payment_method: transaction.payment_method,
  to_card: mapAccountRelation(transaction.to_card),
  to_card_id: transaction.to_card_id,
  to_wallet: mapAccountRelation(transaction.to_wallet),
  to_wallet_id: transaction.to_wallet_id,
  transaction_date: transaction.transaction_date,
  type: transaction.type,
  user_id: transaction.user_id,
  wallet: mapAccountRelation(transaction.wallet),
  wallet_id: transaction.wallet_id,
})

const normalizeDescription = (value: string | undefined) => {
  const description = value?.trim()
  return description ? description : null
}

export const toTransactionMutationValues = (
  values: TransactionFormValues,
  cashWalletId: string | null,
): TransactionMutationValues => {
  if (values.payment_method === 'cash' && !cashWalletId) {
    throw new Error('Add a cash account before recording cash transactions.')
  }

  if (
    values.type === 'transfer' &&
    values.to_payment_method === 'cash' &&
    !cashWalletId
  ) {
    throw new Error('Add a cash account before transferring to cash.')
  }

  const sourceIsWallet =
    values.payment_method === 'ewallet' || values.payment_method === 'lent'
  const paymentMethod =
    values.payment_method === 'lent' ? 'ewallet' : values.payment_method
  const cardId = values.payment_method === 'card' ? values.card_id ?? null : null
  const walletId =
    sourceIsWallet
      ? values.wallet_id ?? null
      : values.payment_method === 'cash'
        ? cashWalletId
        : null
  const toCardId =
    values.type === 'transfer' && values.to_payment_method === 'card'
      ? values.to_card_id ?? null
      : null
  const toWalletId =
    values.type === 'transfer'
      ? values.to_payment_method === 'cash'
        ? cashWalletId
        : values.to_payment_method === 'ewallet' ||
            values.to_payment_method === 'lent'
          ? values.to_wallet_id ?? null
          : null
      : null

  return {
    amount: values.amount,
    card_id: cardId,
    category_id: values.category_id,
    description: normalizeDescription(values.description),
    fee_amount:
      values.type === 'transfer' || values.type === 'withdrawal'
        ? (values.fee_amount ?? 0)
        : 0,
    payment_method: paymentMethod,
    to_card_id: toCardId,
    to_wallet_id: toWalletId,
    transaction_date: values.transaction_date,
    type: values.type,
    wallet_id: walletId,
  }
}
