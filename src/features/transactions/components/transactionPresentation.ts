import type { Transaction } from '@/features/transactions/model/transactions.types'

export const currency = new Intl.NumberFormat('en-PH', {
  currency: 'PHP',
  maximumFractionDigits: 2,
  style: 'currency',
})

export const getSourceName = (transaction: Transaction) =>
  transaction.card?.name || transaction.wallet?.name ||
  (transaction.payment_method === 'cash' ? 'Cash' : 'Account unavailable')

export const getDestinationName = (transaction: Transaction) =>
  transaction.to_card?.name || transaction.to_wallet?.name ||
  (transaction.to_wallet?.walletType === 'cash' ? 'Cash' : 'Account unavailable')

export const getTransactionAccount = (transaction: Transaction) => {
  const source = getSourceName(transaction)
  return transaction.type === 'transfer' ? `${source} → ${getDestinationName(transaction)}` : source
}

export const getPaymentLabel = (transaction: Transaction) => {
  if (transaction.type === 'transfer') {
    return '---'
  }

  if (transaction.payment_method === 'card') {
    return 'Bank Card'
  }

  if (transaction.payment_method === 'ewallet') {
    return transaction.wallet?.walletType === 'lent' ? 'Lent' : 'E-Wallet'
  }

  return 'Cash'
}

export const getAmountStyle = (transaction: Transaction) => {
  if (transaction.type === 'income') {
    return {
      amountClass: 'text-emerald-800 dark:text-emerald-300',
      prefix: '+',
    }
  }

  if (transaction.type === 'transfer') {
    return {
      amountClass: 'text-blue-700 dark:text-blue-400',
      prefix: '',
    }
  }

  if (transaction.type === 'withdrawal') {
    return {
      amountClass: 'text-amber-800 dark:text-amber-300',
      prefix: '-',
    }
  }

  return {
    amountClass: 'text-pink-800 dark:text-pink-300',
    prefix: '-',
  }
}

export function getTransactionLabel(transaction: Transaction) {
  return transaction.description || transaction.category?.name || 'Untitled'
}
