import { Link } from 'react-router'
import {
  ArrowLeft,
  Clock,
  CreditCard,
  Edit3,
  Landmark,
  Search,
  Trash2,
} from 'lucide-react'

import { AppButton, figure, surface, textMuted } from '@/shared/ui'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { TransactionsLoadingRows } from '@/features/transactions/components/TransactionsSkeleton'
import { useDebouncedInput } from '@/shared/hooks/useDebouncedInput'
import { formatDate } from '@/shared/lib/date'
import type { Transaction, TransactionFilterType } from '@/features/transactions/model/transactions.types'

type TransactionsTableProps = {
  currentUserId: string | undefined
  deletingId: string | null
  filterType: TransactionFilterType
  loading: boolean
  onDelete: (transaction: Transaction) => void
  onEdit: (transaction: Transaction) => void
  onFilterChange: (type: TransactionFilterType) => void
  onPageChange: (page: number) => void
  onSearchChange: (value: string) => void
  page: number
  pageSize: number
  searchQuery: string
  totalCount: number
  totalPages: number
  transactions: Transaction[]
}

const filters: TransactionFilterType[] = [
  'all',
  'income',
  'expense',
  'withdrawal',
  'transfer',
]

const currency = new Intl.NumberFormat('en-PH', {
  currency: 'PHP',
  maximumFractionDigits: 2,
  style: 'currency',
})

const getTransactionAccount = (transaction: Transaction) => {
  if (transaction.type === 'transfer') {
    const from = transaction.card?.name ?? transaction.wallet?.name ?? 'Account'
    const to =
      transaction.to_card?.name ?? transaction.to_wallet?.name ?? 'Account'

    return `${from} -> ${to}`
  }

  return transaction.card?.name ?? transaction.wallet?.name ?? 'Cash'
}

const getPaymentLabel = (transaction: Transaction) => {
  if (transaction.type === 'transfer') {
    return '---'
  }

  if (transaction.payment_method === 'card') {
    return 'Bank Card'
  }

  if (transaction.payment_method === 'ewallet') {
    return 'E-Wallet'
  }

  return 'Cash'
}

const getAmountStyle = (transaction: Transaction) => {
  if (transaction.type === 'income') {
    return {
      amountClass: 'text-emerald-700 dark:text-emerald-400',
      badgeClass: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
      prefix: '+',
    }
  }

  if (transaction.type === 'transfer') {
    return {
      amountClass: 'text-blue-700 dark:text-blue-400',
      badgeClass: 'bg-blue-500/12 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300',
      prefix: '',
    }
  }

  if (transaction.type === 'withdrawal') {
    return {
      amountClass: 'text-amber-800 dark:text-amber-300',
      badgeClass: 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200',
      prefix: '-',
    }
  }

  return {
    amountClass: 'text-rose-700 dark:text-rose-400',
    badgeClass: 'bg-rose-500/12 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300',
    prefix: '-',
  }
}

const getVisiblePages = (page: number, totalPages: number) => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  const pages = [1, totalPages]

  for (let value = page - 1; value <= page + 1; value += 1) {
    if (value > 1 && value < totalPages) {
      pages.push(value)
    }
  }

  return [...new Set(pages)].sort((first, second) => first - second)
}

export function TransactionsTable({
  currentUserId,
  deletingId,
  filterType,
  loading,
  onDelete,
  onEdit,
  onFilterChange,
  onPageChange,
  onSearchChange,
  page,
  pageSize,
  searchQuery,
  totalCount,
  totalPages,
  transactions,
}: TransactionsTableProps) {
  const [searchDraft, setSearchDraft] = useDebouncedInput(searchQuery, onSearchChange)

  return (
    <>
      <section className="flex min-w-0 flex-col gap-3.5 xl:flex-row xl:items-end xl:justify-between">
        <search className="min-w-0 flex-1 xl:max-w-md">
          <label
            htmlFor="transaction-search"
            className="mb-1.5 ml-1 block text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400"
          >
            Search Ledger
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
            <input
              id="transaction-search"
              type="search"
              name="transaction-search"
              autoComplete="off"
              placeholder="Description, category..."
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="h-11 w-full rounded-full border border-transparent bg-slate-900/[0.045] pl-10 pr-4 text-sm text-slate-950 placeholder:text-slate-500 transition-[background-color,border-color,box-shadow] hover:bg-slate-900/[0.065] focus:border-pink-600/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink-500/20 dark:bg-white/[0.07] dark:text-slate-100 dark:placeholder:text-slate-400 dark:hover:bg-white/[0.1] dark:focus:border-pink-400/40 dark:focus:bg-slate-900"
            />
          </div>
        </search>

        <div className="min-w-0">
          <p className="mb-1.5 ml-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
            Filter Type
          </p>
          <div
            className="flex flex-wrap gap-1 rounded-[1.5rem] bg-slate-900/[0.045] p-1 sm:rounded-full dark:bg-white/[0.07]"
            role="group"
            aria-label="Filter Type"
          >
            {filters.map((filter) => {
              const selected = filterType === filter
              return (
                <button
                  key={filter}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onFilterChange(filter)}
                  className={`min-h-10 shrink-0 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold capitalize transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.97] motion-reduce:transform-none ${
                    selected
                      ? 'bg-white text-slate-950 shadow-[0_1px_3px_rgb(15_23_42/0.12),0_1px_2px_rgb(15_23_42/0.06)] dark:bg-slate-800 dark:text-white dark:shadow-none'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {filter}
                </button>
              )
            })}
          </div>
        </div>
      </section>

      <section className={`${surface} @container/ledger min-w-0 overflow-hidden`} aria-label="Transactions">
        {loading ? (
          <TransactionsLoadingRows />
        ) : transactions.length ? (
          <>
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80 @min-[48rem]/ledger:hidden">
              {transactions.map((transaction) => (
                <TransactionCard
                  canManage={transaction.user_id === currentUserId}
                  key={transaction.id}
                  deleting={deletingId === transaction.id}
                  transaction={transaction}
                  onDelete={onDelete}
                  onEdit={onEdit}
                />
              ))}
            </div>
            <div className="hidden @min-[48rem]/ledger:block">
              <table className="w-full table-fixed border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/70 dark:border-slate-800/80">
                    <TableHead className="w-[25%]">Transaction</TableHead>
                    <TableHead className="w-[13%]">Category</TableHead>
                    <TableHead className="w-[17%]">Account</TableHead>
                    <TableHead className="w-[12%]">Payment</TableHead>
                    <TableHead className="w-[19%] text-right">Amount</TableHead>
                    <TableHead className="w-[14%] text-center">Action</TableHead>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                  {transactions.map((transaction) => (
                    <TransactionRow
                      canManage={transaction.user_id === currentUserId}
                      key={transaction.id}
                      deleting={deletingId === transaction.id}
                      transaction={transaction}
                      onDelete={onDelete}
                      onEdit={onEdit}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <EmptyState />
        )}
        {totalPages > 1 ? (
          <Pagination page={page} pageSize={pageSize} totalCount={totalCount} totalPages={totalPages} onPageChange={onPageChange} />
        ) : null}
      </section>
    </>
  )
}

function TableHead({ children, className = '' }: { children: string; className?: string }) {
  return (
    <th scope="col" className={`px-3 py-3.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 first:pl-5 last:pr-5 dark:text-slate-400 ${className}`}>
      {children}
    </th>
  )
}

type TransactionItemProps = {
  canManage: boolean
  deleting: boolean
  onDelete: (transaction: Transaction) => void
  onEdit: (transaction: Transaction) => void
  transaction: Transaction
}

function TransactionAmount({ transaction }: { transaction: Transaction }) {
  const { amountClass, prefix } = getAmountStyle(transaction)
  return (
    <div className="min-w-0 text-right">
      <p className={`text-[15px] font-semibold tracking-[-0.01em] ${amountClass}`} data-transaction-amount>
        <FormattedFigure value={`${prefix}${currency.format(transaction.amount)}`} />
      </p>
      {transaction.fee_amount && transaction.fee_amount > 0 ? (
        <p className={`mt-0.5 text-xs ${textMuted}`} data-transaction-fee>
          + <FormattedFigure value={currency.format(transaction.fee_amount)} /> fee
        </p>
      ) : null}
    </div>
  )
}

function TypeBadge({ transaction }: { transaction: Transaction }) {
  const { badgeClass } = getAmountStyle(transaction)
  return (
    <span className={`inline-block max-w-full rounded-full [overflow-wrap:anywhere] px-2.5 py-0.5 text-[11px] font-semibold capitalize ${badgeClass}`}>
      {transaction.type}
    </span>
  )
}

function getTransactionLabel(transaction: Transaction) {
  return transaction.description || transaction.category?.name || 'Untitled'
}

function TransactionActions({ canManage, deleting, transaction, onEdit, onDelete, compact = false }: TransactionItemProps & { compact?: boolean }) {
  if (!canManage) return <span className={`text-xs ${textMuted}`}>View only</span>
  if (transaction.debt_payment_id) {
    const params = new URLSearchParams({ repayment: transaction.debt_payment_id })
    return <Link to={`/debts?${params}`} className="text-xs font-medium text-pink-700 underline dark:text-pink-400">Manage in Debts</Link>
  }

  const label = getTransactionLabel(transaction)
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      <AppButton
        type="button"
        variant="ghost"
        size={compact ? 'icon' : 'sm'}
        onClick={() => onEdit(transaction)}
        disabled={deleting}
        aria-label={`Edit transaction ${label}`}
        className={compact ? 'h-10 w-10' : 'min-h-10'}
      >
        <Edit3 className="h-4 w-4 shrink-0" aria-hidden="true" />
        {compact ? null : <span>Edit</span>}
      </AppButton>
      <AppButton
        type="button"
        variant="danger"
        size={compact ? 'icon' : 'sm'}
        onClick={() => onDelete(transaction)}
        disabled={deleting}
        aria-label={`Delete transaction ${label}`}
        className={compact ? 'h-10 w-10' : 'min-h-10'}
      >
        <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        {compact ? null : <span>Delete</span>}
      </AppButton>
    </div>
  )
}

function TransactionCard(props: TransactionItemProps) {
  const { transaction } = props
  const paymentLabel = getPaymentLabel(transaction)
  return (
    <article className="min-w-0 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 text-xs font-medium text-pink-800 [overflow-wrap:anywhere] dark:text-pink-300">
              {transaction.category?.name || 'Uncategorized'}
            </span>
            <TypeBadge transaction={transaction} />
          </div>
          <p className="mt-1.5 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-slate-950 [overflow-wrap:anywhere] dark:text-white">
            {getTransactionLabel(transaction)}
          </p>
        </div>
        <TransactionAmount transaction={transaction} />
      </div>

      <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 text-xs ${textMuted}`}>
        <div className="flex min-w-0 items-center gap-1.5">
          <Landmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 [overflow-wrap:anywhere]">{getTransactionAccount(transaction)}</span>
          {paymentLabel !== '---' ? <span className="opacity-70">· {paymentLabel}</span> : null}
        </div>
        <span className="flex items-center gap-1">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {formatDate(transaction.transaction_date)}
        </span>
      </div>

      <div className="mt-3 flex justify-end border-t border-slate-200/60 pt-2.5 dark:border-slate-800/70">
        <TransactionActions {...props} />
      </div>
    </article>
  )
}

function TransactionRow(props: TransactionItemProps) {
  const { transaction } = props
  const cellClass = 'px-3 py-4 align-top [overflow-wrap:anywhere]'
  return (
    <tr className="transition-colors duration-150 hover:bg-slate-900/[0.02] dark:hover:bg-white/[0.025]">
      <td className={`${cellClass} pl-5`}>
        <p className="text-[15px] font-semibold leading-snug tracking-[-0.01em] text-slate-950 dark:text-white">
          {getTransactionLabel(transaction)}
        </p>
        <p className={`mt-1 flex flex-wrap items-center gap-1.5 text-xs ${textMuted}`}>
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {formatDate(transaction.transaction_date)}
        </p>
      </td>
      <td className={cellClass}>
        <span className="text-xs font-medium text-pink-800 dark:text-pink-300">
          {transaction.category?.name || 'Uncategorized'}
        </span>
      </td>
      <td className={cellClass}>
        <div className={`flex items-start gap-1.5 text-xs ${textMuted}`}>
          <Landmark className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0">{getTransactionAccount(transaction)}</span>
        </div>
      </td>
      <td className={`${cellClass} text-xs ${textMuted}`}>{getPaymentLabel(transaction)}</td>
      <td className={`${cellClass} text-right`}>
        <TransactionAmount transaction={transaction} />
        <div className="mt-1.5"><TypeBadge transaction={transaction} /></div>
      </td>
      <td className={`${cellClass} pr-5 text-right`}>
        <TransactionActions {...props} compact />
      </td>
    </tr>
  )
}

function EmptyState() {
  return (
    <div className="px-5 py-16 text-center sm:py-20">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-pink-500/10 dark:bg-pink-400/15">
        <CreditCard className="h-7 w-7 text-pink-700 dark:text-pink-300" aria-hidden="true" />
      </div>
      <p className={`text-base font-medium ${textMuted}`}>No entries found</p>
    </div>
  )
}

function Pagination({ onPageChange, page, pageSize, totalCount, totalPages }: {
  onPageChange: (page: number) => void
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
}) {
  const visiblePages = getVisiblePages(page, totalPages)
  const fromIndex = (page - 1) * pageSize + 1
  const toIndex = Math.min(page * pageSize, totalCount)

  return (
    <div className="flex min-w-0 flex-col items-center justify-between gap-4 border-t border-slate-200/70 px-5 py-4 dark:border-slate-800/80 @min-[48rem]/ledger:flex-row">
      <p className={`text-xs font-medium sm:text-sm ${textMuted}`}>
        Showing <span className={figure}>{fromIndex}</span> to <span className={figure}>{toIndex}</span> of <span className={figure}>{totalCount}</span>
      </p>
      <nav className="flex min-w-0 flex-wrap items-center justify-center gap-1.5" aria-label="Transaction pagination">
        <PaginationButton disabled={page === 1} label="Previous page" onClick={() => onPageChange(Math.max(1, page - 1))} />
        {visiblePages.map((visiblePage, index) => {
          const previousPage = visiblePages[index - 1]
          const showGap = previousPage !== undefined && visiblePage - previousPage > 1
          return (
            <span key={visiblePage} className="flex items-center gap-1.5">
              {showGap ? <span className={`text-sm ${textMuted}`}>...</span> : null}
              <AppButton
                type="button"
                size="icon"
                variant={page === visiblePage ? 'primary' : 'secondary'}
                aria-current={page === visiblePage ? 'page' : undefined}
                onClick={() => onPageChange(visiblePage)}
                className={`h-10 w-10 transition-[transform] ${figure}`}
              >
                {visiblePage}
              </AppButton>
            </span>
          )
        })}
        <PaginationButton disabled={page === totalPages} label="Next page" next onClick={() => onPageChange(Math.min(totalPages, page + 1))} />
      </nav>
    </div>
  )
}

function PaginationButton({ disabled, label, next = false, onClick }: {
  disabled: boolean
  label: string
  next?: boolean
  onClick: () => void
}) {
  return (
    <AppButton type="button" variant="secondary" size="icon" onClick={onClick} disabled={disabled} className="h-10 w-10" aria-label={label}>
      <ArrowLeft className={`h-4 w-4 ${next ? 'rotate-180' : ''}`} aria-hidden="true" />
    </AppButton>
  )
}
