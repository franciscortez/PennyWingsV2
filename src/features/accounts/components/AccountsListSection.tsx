import {
  FaBuildingColumns,
  FaEye,
  FaEyeSlash,
  FaHandHoldingDollar,
  FaMoneyBillWave,
  FaPencil,
  FaRightFromBracket,
  FaRotateLeft,
  FaShareNodes,
  FaTrashCan,
  FaUser,
  FaUsers,
  FaWallet,
} from 'react-icons/fa6'
import type { ReactNode } from 'react'
import { AppButton } from '@/shared/ui/Button'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { surface, textMuted } from '@/shared/ui/surfaces'

import { AccountFace } from '@/features/accounts/components/AccountFace'
import type { Account, AccountKind } from '@/features/accounts/model/accounts.types'

type AccountsListSectionProps = {
  accounts: Account[]
  archivedView?: boolean
  archivingId?: string | null
  currentUserId?: string
  emptyDescription: string
  emptyTitle: string
  loading: boolean
  onArchive?: (account: Account) => void
  onEdit?: (account: Account) => void
  onLeave?: (account: Account) => void
  onRestore?: (account: Account) => void
  onShare?: (account: Account) => void
  onToggleHidden?: (account: Account) => void
  restoringId?: string | null
  variant: AccountKind | 'all'
}

const currency = new Intl.NumberFormat('en-PH', {
  currency: 'PHP',
  minimumFractionDigits: 2,
  style: 'currency',
})

export function AccountsListSection({
  accounts,
  archivedView,
  archivingId,
  currentUserId,
  emptyDescription,
  emptyTitle,
  loading,
  onArchive,
  onEdit,
  onLeave,
  onRestore,
  onShare,
  onToggleHidden,
  restoringId,
  variant,
}: AccountsListSectionProps) {
  if (loading) {
    return (
      <div className="account-grid">
        {[1, 2, 3, 4, 5, 6].map((item) => (
          <div
            key={item}
            className={`${surface} min-w-0 overflow-hidden`}
          >
            <div className="h-28 motion-safe:animate-pulse bg-pink-100 dark:bg-slate-800" />
            <div className="space-y-4 p-5">
              <div className="h-4 w-2/3 motion-safe:animate-pulse rounded-full bg-pink-100 dark:bg-slate-800" />
              <div className="h-3 w-1/2 motion-safe:animate-pulse rounded-full bg-pink-50 dark:bg-slate-800" />
              <div className="h-16 motion-safe:animate-pulse rounded-2xl bg-pink-50 dark:bg-slate-950" />
              <div className="h-10 motion-safe:animate-pulse rounded-2xl bg-pink-50 dark:bg-slate-800" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (!accounts.length) {
    const EmptyIcon =
      variant === 'card'
        ? FaBuildingColumns
        : variant === 'cash'
          ? FaMoneyBillWave
          : variant === 'lent'
            ? FaHandHoldingDollar
            : FaWallet

    return (
      <div className="account-empty" role="status">
        <div className="mb-3 flex justify-center text-pink-800 dark:text-pink-300">
          <EmptyIcon className="h-7 w-7" aria-hidden="true" />
        </div>
        <p className="mb-2 text-lg font-semibold text-slate-950 dark:text-white">
          {emptyTitle}
        </p>
        <p className={`mx-auto max-w-sm text-sm leading-relaxed ${textMuted}`}>
          {emptyDescription}
        </p>
      </div>
    )
  }

  return (
    <div className="account-grid">
      {accounts.map((account) => (
        <AccountCard
          key={`${account.kind}-${account.id}`}
          account={account}
          archivedView={archivedView}
          archivingId={archivingId}
          currentUserId={currentUserId}
          onArchive={onArchive}
          onEdit={onEdit}
          onLeave={onLeave}
          onRestore={onRestore}
          onShare={onShare}
          onToggleHidden={onToggleHidden}
          restoringId={restoringId}
        />
      ))}
    </div>
  )
}

function AccountCard({
  account,
  archivedView,
  archivingId,
  currentUserId,
  onArchive,
  onEdit,
  onLeave,
  onRestore,
  onShare,
  onToggleHidden,
  restoringId,
}: {
  account: Account
  archivedView?: boolean
  archivingId?: string | null
  currentUserId?: string
  onArchive?: (account: Account) => void
  onEdit?: (account: Account) => void
  onLeave?: (account: Account) => void
  onRestore?: (account: Account) => void
  onShare?: (account: Account) => void
  onToggleHidden?: (account: Account) => void
  restoringId?: string | null
}) {
  const isDeleting = archivingId === account.id
  const isRestoring = restoringId === account.id
  const isOwner = account.canManage || !currentUserId
  const isShared = !isOwner
  const accessBadge = isShared ? (
    <span className={`flex flex-wrap items-center gap-1.5 text-sm ${textMuted}`}>
      <FaUsers className="h-3 w-3" aria-hidden="true" />
      {account.accessRole === 'transactor'
        ? 'Shared · Can transact'
        : 'Shared · View only'}
    </span>
  ) : (
    <span className={`flex flex-wrap items-center gap-1.5 text-sm ${textMuted}`}>
      <FaUser className="h-3 w-3" aria-hidden="true" />
      Owner
    </span>
  )

  return (
    <article
      aria-label={account.name}
      className="account-item"
    >
      <header>
        <h3>{account.name}</h3>
        {accessBadge}
      </header>
      <div className="account-item-total">
        <span className="sr-only">Current Balance</span>
        <p data-account-balance>
          <FormattedFigure value={currency.format(account.balance)} />
        </p>
      </div>
      <div data-account-artwork>
        <AccountFace account={account} />
      </div>

      <footer className="account-footer">
        <div>
          {account.isHidden ? (
            <span className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-200">
              Hidden
            </span>
          ) : (
            <span className={`text-sm ${textMuted}`}>
              {isDeleting ? 'Deleting' : account.isActive ? 'Active' : 'Inactive'}
            </span>
          )}
        </div>

        <div className="account-controls">
          {archivedView && onRestore ? (
            <IconButton
              disabled={isDeleting || isRestoring}
              label={`Restore ${account.name}`}
              title="Restore account"
              tone="blue"
              onClick={() => onRestore(account)}
            >
              <FaRotateLeft className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          ) : null}
          {archivedView && onArchive ? (
            <IconButton
              disabled={isDeleting || isRestoring}
              label={`Permanently delete ${account.name}`}
              title="Permanently delete account"
              tone="red"
              onClick={() => onArchive(account)}
            >
              <FaTrashCan className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          ) : null}
          {!archivedView && isOwner && onShare && account.kind !== 'cash' && account.kind !== 'lent' ? (
            <IconButton
              disabled={isDeleting}
              label={`Share ${account.name}`}
              title="Share account"
              tone="blue"
              onClick={() => onShare(account)}
            >
              <FaShareNodes className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          ) : null}
          {!archivedView && isOwner && onEdit ? (
            <IconButton
              disabled={isDeleting}
              label={`Edit ${account.name}`}
              title="Edit account"
              tone="pink"
              onClick={() => onEdit(account)}
            >
              <FaPencil className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          ) : null}
          {!archivedView && onToggleHidden ? (
            account.isHidden ? (
              <AppButton
                type="button"
                variant="secondary"
                onClick={() => onToggleHidden(account)}
                aria-label={`Unhide ${account.name}`}
                title="Unhide account"
                className="min-h-[44px] px-3 py-1 text-sm"
              >
                <FaEye className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Unhide</span>
              </AppButton>
            ) : (
              <IconButton
                disabled={false}
                label={`Hide ${account.name}`}
                title="Hide account"
                tone="blue"
                onClick={() => onToggleHidden(account)}
              >
                <FaEyeSlash className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            )
          ) : null}
          {!archivedView && isOwner && onArchive ? (
            <IconButton
              disabled={isDeleting}
              label={`Delete ${account.name}`}
              title="Delete account"
              tone="red"
              onClick={() => onArchive(account)}
            >
              <FaTrashCan className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          ) : null}
          {!archivedView && isShared && onLeave ? (
            <IconButton
              disabled={false}
              label={`Leave ${account.name}`}
              title="Leave shared account"
              tone="red"
              onClick={() => onLeave(account)}
            >
              <FaRightFromBracket className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          ) : null}
        </div>
      </footer>
    </article>
  )
}

function IconButton({
  children,
  disabled,
  label,
  onClick,
  title,
  tone,
}: {
  children: ReactNode
  disabled: boolean
  label: string
  onClick: () => void
  title: string
  tone: 'blue' | 'pink' | 'red'
}) {

  return (
    <AppButton
      type="button"
      size="icon"
      variant={tone === 'red' ? 'danger' : 'ghost'}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="size-[44px] shrink-0"
      aria-label={label}
    >
      {children}
    </AppButton>
  )
}
