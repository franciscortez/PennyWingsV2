import { fetchAccountBalance, processTransaction } from '@/features/transactions/api/transactions.service'
import type { TransactionFormValues, TransactionMutationValues } from '@/features/transactions/model/transactions.types'

const isDeduction = (type: TransactionFormValues['type']) =>
  type === 'expense' || type === 'withdrawal' || type === 'transfer'

const checkBalance = async (values: TransactionMutationValues) => {
  if (!isDeduction(values.type)) {
    return
  }

  const balance = await fetchAccountBalance({
    card_id: values.card_id,
    wallet_id: values.wallet_id,
  })

  const requiredAmount = values.amount + values.fee_amount
  const roundingTolerance =
    Number.EPSILON * Math.max(1, Math.abs(requiredAmount), Math.abs(balance)) * 2

  if (requiredAmount - balance > roundingTolerance) {
    throw new Error('Insufficient balance.')
  }
}

export async function createTransaction(values: TransactionMutationValues) {
  await checkBalance(values)
  await processTransaction(values)
}
