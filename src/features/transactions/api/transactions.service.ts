import { supabase } from '@/shared/api/supabase'
import type { Database, Tables } from '@/shared/api/database.types'
import { AppError } from '@/shared/lib/errors'
import type { TransactionMutationValues, TransactionsListData, TransactionsListParams } from '@/features/transactions/model/transactions.types'
import { mapTransaction, type RawTransactionRow } from '@/features/transactions/api/transactions.mapper'

const TX_SELECT = `
  id, user_id, created_by, type, payment_method, amount, fee_amount, description,
  transaction_date, created_at, debt_payment_id,
  card_id, wallet_id, category_id, to_card_id, to_wallet_id,
  category:categories(id, name, type, icon, color),
  card:bank_cards!transactions_card_id_fkey(card_name, color),
  wallet:e_wallets!transactions_wallet_id_fkey(wallet_name, wallet_type, color),
  to_card:bank_cards!transactions_to_card_id_fkey(card_name, color),
  to_wallet:e_wallets!transactions_to_wallet_id_fkey(wallet_name, wallet_type, color)
`

type BalanceRow = Pick<Tables<'bank_cards'>, 'balance'>

type ProcessTransactionArgs =
  Database['public']['Functions']['process_transaction_checked']['Args']

type UpdateTransactionArgs =
  Database['public']['Functions']['update_transaction_checked']['Args']

const checkedTransactionError = (error: { code?: string; message?: string }) =>
  error.code === 'P0001' && error.message === 'Insufficient balance.'
    ? new AppError('Insufficient balance.', { cause: error, code: error.code })
    : AppError.from(error)

export const emptyTransactionsListData: TransactionsListData = {
  totalCount: 0,
  totalPages: 0,
  transactions: [],
}

export const fetchTransactions = async ({
  page,
  pageSize,
  search,
  type,
}: TransactionsListParams): Promise<TransactionsListData> => {
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1
  const cleanedSearch = search.trim()

  let countQuery = supabase
    .from('transactions')
    .select('id', { count: 'exact', head: true })
    .retry(false)

  let dataQuery = supabase
    .from('transactions')
    .select(TX_SELECT)
    .retry(false)
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to)

  if (type !== 'all') {
    countQuery = countQuery.eq('type', type)
    dataQuery = dataQuery.eq('type', type)
  }

  if (cleanedSearch) {
    countQuery = countQuery.ilike('description', `%${cleanedSearch}%`)
    dataQuery = dataQuery.ilike('description', `%${cleanedSearch}%`)
  }

  const [countResult, dataResult] = await Promise.all([
    countQuery,
    dataQuery.overrideTypes<RawTransactionRow[]>(),
  ])
  const firstError = countResult.error ?? dataResult.error

  if (firstError) {
    throw AppError.from(firstError)
  }

  const totalCount = countResult.count ?? 0

  return {
    totalCount,
    totalPages: Math.ceil(totalCount / pageSize),
    transactions: (dataResult.data ?? []).map(mapTransaction),
  }
}

export const fetchAccountBalance = async (
  account: Pick<TransactionMutationValues, 'card_id' | 'wallet_id'>,
) => {
  if (account.card_id) {
    const { data, error } = await supabase
      .from('bank_cards')
      .select('balance')
      .retry(false)
      .eq('id', account.card_id)
      .single<BalanceRow>()

    if (error) {
      throw AppError.from(error)
    }

    return Number(data?.balance ?? 0)
  }

  if (account.wallet_id) {
    const { data, error } = await supabase
      .from('e_wallets')
      .select('balance')
      .retry(false)
      .eq('id', account.wallet_id)
      .single<BalanceRow>()

    if (error) {
      throw AppError.from(error)
    }

    return Number(data?.balance ?? 0)
  }

  return 0
}

export const processTransaction = async (values: TransactionMutationValues) => {
  /*
   * PostgreSQL does not expose function-argument nullability to the type
   * generator. These account IDs and the description intentionally use SQL
   * NULL when they do not apply to a transaction.
   */
  const args = {
    p_amount: values.amount,
    p_card_id: values.card_id,
    p_category_id: values.category_id,
    p_description: values.description,
    p_fee_amount: values.fee_amount,
    p_payment_method: values.payment_method,
    p_to_card_id: values.to_card_id,
    p_to_wallet_id: values.to_wallet_id,
    p_transaction_date: values.transaction_date,
    p_type: values.type,
    p_wallet_id: values.wallet_id,
  } as unknown as ProcessTransactionArgs
  const { error } = await supabase.rpc('process_transaction_checked', args)

  if (error) throw checkedTransactionError(error)
}

export const updateTransaction = async (
  id: string,
  values: TransactionMutationValues,
) => {
  const args = {
    p_amount: values.amount,
    p_card_id: values.card_id,
    p_category_id: values.category_id,
    p_description: values.description,
    p_fee_amount: values.fee_amount,
    p_id: id,
    p_payment_method: values.payment_method,
    p_to_card_id: values.to_card_id,
    p_to_wallet_id: values.to_wallet_id,
    p_transaction_date: values.transaction_date,
    p_type: values.type,
    p_wallet_id: values.wallet_id,
  } as unknown as UpdateTransactionArgs
  const { error } = await supabase.rpc('update_transaction_checked', args)

  if (error) throw checkedTransactionError(error)
}

export const deleteTransaction = async (id: string) => {
  const { error } = await supabase.rpc('delete_transaction', {
    p_id: id,
  })

  if (error) throw AppError.from(error)
}
