import { useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowLeft,
  ChevronRight,
  Edit3,
  Search,
  Trash2,
} from 'lucide-react'

import { AppButton, figure, textMuted } from '@/shared/ui'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { TransactionsLoadingRows } from '@/features/transactions/components/TransactionsSkeleton'
import { useDebouncedInput } from '@/shared/hooks/useDebouncedInput'
import { paymentPath } from '@/shared/config/payments'
import { formatDate } from '@/shared/lib/date'
import type { Transaction, TransactionFilterType } from '@/features/transactions/model/transactions.types'
import { TransactionDetails } from './TransactionDetails'
import { currency, getAmountStyle, getPaymentLabel, getTransactionAccount, getTransactionLabel } from './transactionPresentation'

type TransactionsTableProps = {
  currentUserId: string | undefined
  deletingId: string | null
  filterType: TransactionFilterType
  loading: boolean
  onDelete: (transaction: Transaction) => void
  onEdit: (transaction: Transaction) => void
  onFilterChange: (type: TransactionFilterType, search: string) => void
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
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = selectedId ? transactions.find(item => item.id === selectedId) : null
  if (selectedId && !selected) setSelectedId(null)

  const pendingSearch = useRef(false)
  const [searchDraft, setSearchDraft] = useDebouncedInput(searchQuery, value => {
    if (pendingSearch.current) onSearchChange(value)
    pendingSearch.current = false
  })

  return (
    <>
      <section className="activity-tools" aria-label="Search and filter">
        <search>
          <label htmlFor="transaction-search" className="sr-only">Search Ledger</label>
          <Search aria-hidden="true" />
          <input
            id="transaction-search"
            type="search"
            name="transaction-search"
            autoComplete="off"
            placeholder="Search descriptions…"
            value={searchDraft}
            onChange={event => {
              pendingSearch.current = true
              setSearchDraft(event.target.value)
            }}
          />
        </search>
        <div role="group" aria-label="Filter Type" className="activity-filters">
          {filters.map(filter => (
            <button
              key={filter}
              type="button"
              aria-pressed={filterType === filter}
              onClick={() => {
                pendingSearch.current = false
                onFilterChange(filter, searchDraft)
              }}
            >
              {filter}
            </button>
          ))}
        </div>
      </section>

      <section
        className="activity-ledger @container/ledger"
        aria-label="Transactions"
        onFocus={event => {
          if (event.target.matches(':focus-visible')) {
            event.target.scrollIntoView?.({ block: 'nearest', behavior: 'instant' })
          }
        }}
      >
        {loading ? (
          <TransactionsLoadingRows />
        ) : transactions.length ? (
          <>
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80 @min-[53rem]/ledger:hidden">
              {transactions.map((transaction) => (
                <TransactionCard
                  onDetails={setSelectedId}
                  canManage={transaction.user_id === currentUserId}
                  key={transaction.id}
                  deleting={deletingId === transaction.id}
                  transaction={transaction}
                  onDelete={onDelete}
                  onEdit={onEdit}
                />
              ))}
            </div>
            <div className="hidden @min-[53rem]/ledger:block">
              <table className="w-full table-fixed border-collapse text-left text-sm">
                <thead>
                  <tr>
                    <TableHead className="w-[26%]">Transaction</TableHead>
                    <TableHead className="w-[18%]">Category</TableHead>
                    <TableHead className="w-[21%]">Account</TableHead>
                    <TableHead className="w-[21%] text-right">Amount</TableHead>
                    <TableHead className="w-[14%] text-center">Actions</TableHead>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                  {transactions.map((transaction) => (
                    <TransactionRow
                      onDetails={setSelectedId}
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
      {selected && (
        <TransactionDetails
          transaction={selected}
          canManage={selected.user_id === currentUserId}
          deleting={deletingId === selected.id}
          onClose={() => setSelectedId(null)}
          onDelete={() => onDelete(selected)}
          onEdit={() => {
            setSelectedId(null)
            onEdit(selected)
          }}
        />
      )}
    </>
  )
}

function TableHead({ children, className = '' }: { children: string; className?: string }) {
  return (
    <th scope="col" className={className}>
      {children}
    </th>
  )
}

type TransactionItemProps = {
  onDetails: (id: string) => void
  canManage: boolean
  deleting: boolean
  onDelete: (transaction: Transaction) => void
  onEdit: (transaction: Transaction) => void
  transaction: Transaction
}

function TransactionAmount({ transaction }: { transaction: Transaction }) {
  const { amountClass, prefix } = getAmountStyle(transaction)
  return (
    <div className="activity-amount">
      <p className={amountClass} data-transaction-amount>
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

function TransactionType({ transaction }: { transaction: Transaction }) {
  return <span className="capitalize">{transaction.type}</span>
}

function TransactionActions({ canManage, deleting, transaction, onEdit, onDelete }: TransactionItemProps) {
  if (!canManage) return <span className={`text-xs ${textMuted}`}>View only</span>
  if (transaction.debt_payment_id) {
    return <Link to={paymentPath('debts', { repayment: transaction.debt_payment_id })} className="activity-debts">Manage in Debts</Link>
  }

  const label = getTransactionLabel(transaction)
  return (
    <div className="activity-actions">
      <AppButton
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => onEdit(transaction)}
        disabled={deleting}
        aria-label={`Edit transaction ${label}`}
      >
        <Edit3 className="h-4 w-4 shrink-0" aria-hidden="true" />
      </AppButton>
      <AppButton
        type="button"
        variant="danger"
        size="icon"
        onClick={event => {
          event.currentTarget.focus({ preventScroll: true })
          onDelete(transaction)
        }}
        disabled={deleting}
        aria-label={`Delete transaction ${label}`}
      >
        <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      </AppButton>
    </div>
  )
}

function AccountDetails({ transaction }: { transaction: Transaction }) {
  const payment = getPaymentLabel(transaction)
  return (
    <div className="activity-account">
      <span>{getTransactionAccount(transaction)}</span>
      {payment !== '---' && <span>{payment}</span>}
    </div>
  )
}

function DetailsButton({ transaction, onDetails }: TransactionItemProps) {
  const label = getTransactionLabel(transaction)
  return (
    <button
      type="button"
      aria-label={`View transaction details for ${label}`}
      aria-haspopup="dialog"
      className="txn-details-trigger"
      onClick={event => {
        event.currentTarget.focus({ preventScroll: true })
        onDetails(transaction.id)
      }}
    >
      <span dir="auto">{label}</span>
      <ChevronRight size={16} aria-hidden="true" />
    </button>
  )
}

function TransactionCard(props: TransactionItemProps) {
  const { transaction } = props
  return (
    <article className="activity-record">
      <div className="activity-line">
        <h2><DetailsButton {...props} /></h2>
        <TransactionAmount transaction={transaction} />
      </div>
      <div className="activity-meta">
        <TransactionType transaction={transaction} />
        <span>{transaction.category?.name || 'Uncategorized'}</span>
      </div>
      <AccountDetails transaction={transaction} />
      <div className="activity-line">
        <time dateTime={transaction.transaction_date}>{formatDate(transaction.transaction_date)}</time>
        <TransactionActions {...props} />
      </div>
    </article>
  )
}

function TransactionRow(props: TransactionItemProps) {
  const { transaction } = props
  return (
    <tr>
      <td>
        <p><DetailsButton {...props} /></p>
        <time dateTime={transaction.transaction_date}>{formatDate(transaction.transaction_date)}</time>
      </td>
      <td>
        <p>{transaction.category?.name || 'Uncategorized'}</p>
        <TransactionType transaction={transaction} />
      </td>
      <td><AccountDetails transaction={transaction} /></td>
      <td><TransactionAmount transaction={transaction} /></td>
      <td className="text-center"><TransactionActions {...props} /></td>
    </tr>
  )
}

function EmptyState() {
  return (
    <div className="activity-empty" role="status">
      <p>No entries found</p>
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
    <div className="flex min-w-0 flex-col items-center justify-between gap-4 border-t border-slate-200/70 px-5 py-4 dark:border-slate-800/80 @min-[53rem]/ledger:flex-row">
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
                className={`min-h-11 min-w-11 h-auto w-auto px-2 transition-[transform] ${figure}`}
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
    <AppButton type="button" variant="secondary" size="icon" onClick={onClick} disabled={disabled} className="min-h-11 min-w-11 h-auto w-auto px-2" aria-label={label}>
      <ArrowLeft className={`h-4 w-4 ${next ? 'rotate-180' : ''}`} aria-hidden="true" />
    </AppButton>
  )
}
