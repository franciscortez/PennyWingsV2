import { ChevronDown, Plus, Search, UsersRound } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'

import '@/styles/finance.css'
import './accounts.css'
import { useAccountsData } from '@/workflows/account-management/useAccountsData'
import { useArchivedAccountsData } from '@/workflows/account-management/useArchivedAccountsData'
import { useAccountMembership } from '@/features/shared-accounts'
import { useAuth } from '@/features/auth'
import { OfflineDataState } from '@/shared/ui/OfflineDataState'
import { useUnavailableOfflineData } from '@/shared/hooks/useUnavailableOfflineData'
import { useErrorAlert } from '@/shared/hooks/useErrorAlert'
import { alerts } from '@/shared/lib/alert'
import {
  AccountCreationWizard,
  AccountsListSection,
  AccountsSkeleton,
  CategoryBalanceCards,
  EditAccountModal,
  TotalBalanceSection,
} from '@/features/accounts'
import { JoinAccountModal } from '@/features/shared-accounts'
import { ShareAccountModal } from '@/features/shared-accounts'
import type { Account, AccountCreateValues, AccountUpdateValues } from '@/features/accounts/model'

type AccountTab = 'all' | 'cards' | 'wallets' | 'cash' | 'lent'

const tabs: Array<{
  id: AccountTab
  label: string
}> = [
  { id: 'all', label: 'All' },
  { id: 'cards', label: 'Cards' },
  { id: 'wallets', label: 'E-Wallet' },
  { id: 'cash', label: 'Cash' },
  { id: 'lent', label: 'Lent' },
]

const getTabFromUrl = (value: string | null): AccountTab =>
  value === 'cards' ||
  value === 'wallets' ||
  value === 'cash' ||
  value === 'lent'
    ? value
    : 'all'

const matchesSearch = (account: Account, searchQuery: string) => {
  const query = searchQuery.trim().toLowerCase()

  if (!query) {
    return true
  }

  return (
    account.name.toLowerCase().includes(query) ||
    account.accountType.toLowerCase().includes(query) ||
    account.kind.toLowerCase().includes(query)
  )
}

export default function Accounts() {
  const { user } = useAuth()
  const {
    accounts,
    addAccount,
    archiveAccount,
    archivingId,
    editAccount,
    error,
    loading,
    hasLoadedData,
    saving,
    totalBalance,
    reload,
    setHidden,
  } = useAccountsData(user?.id)
  useErrorAlert(error)
  const unavailable = useUnavailableOfflineData(hasLoadedData)
  const { leaveAccount, toggleHidden } = useAccountMembership(user?.id)
  const {
    accounts: archivedAccounts,
    deleteArchivedAccount,
    deletingId: archiveDeletingId,
    restoreAccount,
    restoringId: archiveRestoringId,
  } = useArchivedAccountsData(user?.id)
  const [searchParams, setSearchParams] = useSearchParams()
  const [wizardOpen, setWizardOpen] = useState(false)
  const [editingAccount, setEditingAccount] = useState<Account | null>(null)
  const [sharingAccount, setSharingAccount] = useState<Account | null>(null)
  const [joinModalOpen, setJoinModalOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [showHidden, setShowHidden] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const activeTab = getTabFromUrl(searchParams.get('tab'))

  const visibleAccounts = useMemo(
    () => accounts.filter((account) => !account.isHidden),
    [accounts],
  )
  const hiddenAccounts = useMemo(
    () => accounts.filter((account) => account.isHidden),
    [accounts],
  )

  const cardAccounts = useMemo(
    () =>
      visibleAccounts.filter(
        (account) => account.kind === 'card' && matchesSearch(account, searchQuery),
      ),
    [visibleAccounts, searchQuery],
  )
  const walletAccounts = useMemo(
    () =>
      visibleAccounts.filter(
        (account) =>
          account.kind === 'wallet' && matchesSearch(account, searchQuery),
      ),
    [visibleAccounts, searchQuery],
  )
  const cashAccounts = useMemo(
    () =>
      visibleAccounts.filter(
        (account) => account.kind === 'cash' && matchesSearch(account, searchQuery),
      ),
    [visibleAccounts, searchQuery],
  )
  const lentAccounts = useMemo(
    () =>
      visibleAccounts.filter(
        (account) => account.kind === 'lent' && matchesSearch(account, searchQuery),
      ),
    [visibleAccounts, searchQuery],
  )
  const allFilteredAccounts = useMemo(
    () => visibleAccounts.filter((account) => matchesSearch(account, searchQuery)),
    [visibleAccounts, searchQuery],
  )
  const accountCounts = useMemo(
    () => ({
      cards: visibleAccounts.filter((account) => account.kind === 'card').length,
      cash: visibleAccounts.filter((account) => account.kind === 'cash').length,
      lent: visibleAccounts.filter((account) => account.kind === 'lent').length,
      wallets: visibleAccounts.filter((account) => account.kind === 'wallet').length,
    }),
    [visibleAccounts],
  )
  const tabCounts: Record<AccountTab, number> = {
    all: allFilteredAccounts.length,
    cards: cardAccounts.length,
    cash: cashAccounts.length,
    lent: lentAccounts.length,
    wallets: walletAccounts.length,
  }

  const bankBalance = useMemo(
    () => visibleAccounts.filter((a) => a.kind === 'card').reduce((sum, a) => sum + a.balance, 0),
    [visibleAccounts],
  )
  const walletBalance = useMemo(
    () => visibleAccounts.filter((a) => a.kind === 'wallet').reduce((sum, a) => sum + a.balance, 0),
    [visibleAccounts],
  )
  const cashBalance = useMemo(
    () => visibleAccounts.filter((a) => a.kind === 'cash').reduce((sum, a) => sum + a.balance, 0),
    [visibleAccounts],
  )
  const lentBalance = useMemo(
    () => visibleAccounts.filter((a) => a.kind === 'lent').reduce((sum, a) => sum + a.balance, 0),
    [visibleAccounts],
  )

  const openWizard = useCallback(() => {
    setWizardOpen(true)
  }, [])

  if (unavailable) return <OfflineDataState />
  if (loading) return <AccountsSkeleton />
  if (error && !hasLoadedData) {
    return (
      <div className="accounts-design font-geist">
        <h1>My Accounts</h1>
        <section className="account-error" role="alert">
          <p>We couldn’t load your accounts.</p>
          <button type="button" onClick={() => reload()}>Try again</button>
        </section>
      </div>
    )
  }

  const closeWizard = () => {
    if (!saving) {
      setWizardOpen(false)
    }
  }

  const openEditModal = (account: Account) => {
    setEditingAccount(account)
  }

  const closeEditModal = () => {
    if (!saving) {
      setEditingAccount(null)
    }
  }

  const handleTabChange = (tab: AccountTab) => {
    setSearchParams((current) => { const next = new URLSearchParams(current); next.set('tab', tab); return next })
  }

  const handleCreateAccount = async (values: AccountCreateValues) => {
    const { error: accountError } = await addAccount(values)

    if (accountError) {
      alerts.error(accountError.message)
      return false
    }

    alerts.success('Account created.')
    setWizardOpen(false)
    return true
  }

  const handleUpdateAccount = async (values: AccountUpdateValues) => {
    if (!editingAccount) {
      return false
    }

    const { error: updateError } = await editAccount(editingAccount.id, values)

    if (updateError) {
      alerts.error(updateError.message)
      return false
    }

    alerts.success('Account updated.')
    setEditingAccount(null)
    return true
  }

  const handleArchiveAccount = async (account: Account) => {
    const confirmed = await alerts.confirm({
      cancelButtonText: 'Cancel',
      confirmButtonText: 'Archive Account',
      icon: 'question',
      text: `Archive "${account.name}"? You can restore it later from Archived Accounts.`,
      title: 'Archive account?',
    })

    if (!confirmed) {
      return
    }

    const { error: archiveError } = await archiveAccount(account.id, account.kind)

    if (archiveError) {
      alerts.error(archiveError.message)
    } else {
      alerts.success('Account archived.')
    }
  }

  const handleToggleHidden = async (account: Account) => {
    const { membershipId } = account

    if (!account.canManage && !membershipId) return

    if (!account.isHidden) {
      const confirmed = await alerts.confirm({
        cancelButtonText: 'Cancel',
        confirmButtonText: 'Hide Account',
        focusCancel: true,
        focusConfirm: false,
        icon: 'question',
        text: `Are you sure you want to hide "${account.name}"? Its balance leaves the Accounts total but still counts toward your Dashboard net worth.`,
        title: 'Hide account?',
      })

      if (!confirmed) {
        return
      }
    }

    const { error: toggleError } =
      account.canManage || !membershipId
        ? await setHidden(account.id, account.kind, !account.isHidden)
        : await toggleHidden(membershipId, !account.isHidden)

    if (toggleError) {
      alerts.error(toggleError.message)
    } else {
      alerts.success(account.isHidden ? 'Account unhidden.' : 'Account hidden.')
    }
  }

  const handleLeaveAccount = async (account: Account) => {
    if (!account.membershipId) return

    const confirmed = await alerts.confirmDelete(
      'Shared Account',
      `You’ll lose access to “${account.name}” until the owner invites you again.`,
      'Leave account',
      'Leave shared account?',
    )

    if (!confirmed) {
      return
    }

    const { error: leaveError } = await leaveAccount(account.membershipId)

    if (leaveError) {
      alerts.error(leaveError.message)
    } else {
      alerts.success('You left the shared account.')
    }
  }

  const handleRestoreArchived = async (account: Account) => {
    const confirmed = await alerts.confirm({
      cancelButtonText: 'Cancel',
      confirmButtonText: 'Restore Account',
      icon: 'question',
      text: `${account.name} will appear in your active accounts again.`,
      title: 'Restore archived account?',
    })

    if (!confirmed) {
      return
    }

    const { error: restoreError } = await restoreAccount(account.id, account.kind)

    if (restoreError) {
      alerts.error(restoreError.message)
    } else {
      alerts.success('Account restored.')
    }
  }

  const handleDeleteArchived = async (account: Account) => {
    const confirmed = await alerts.confirmDelete(
      'Archived Account',
      `This permanently removes the account record for “${account.name}”. You can’t undo this action.`,
      'Delete account',
    )

    if (!confirmed) {
      return
    }

    const { error: deleteError } = await deleteArchivedAccount(
      account.id,
      account.kind,
    )

    if (deleteError) {
      alerts.error(deleteError.message)
    } else {
      alerts.success('Account permanently deleted.')
    }
  }

  return (
    <>
      <div
        className="accounts-design font-geist"
        onFocus={event => {
          if (event.target.matches('button:focus-visible, input:focus-visible')) {
            event.target.scrollIntoView?.({ block: 'nearest', behavior: 'instant' })
          }
        }}
      >
        <h1>My Accounts</h1>
        <section className="account-overview" aria-label="Account overview">
          <TotalBalanceSection
            cardCount={accountCounts.cards}
            cashCount={accountCounts.cash}
            hiddenCount={hiddenAccounts.length}
            lentCount={accountCounts.lent}
            loading={loading}
            total={totalBalance}
            walletCount={accountCounts.wallets}
          />

          <CategoryBalanceCards
            counts={{ card: accountCounts.cards, wallet: accountCounts.wallets, cash: accountCounts.cash, lent: accountCounts.lent }}
            bankBalance={bankBalance}
            cashBalance={cashBalance}
            lentBalance={lentBalance}
            loading={loading}
            walletBalance={walletBalance}
          />
          <div className="account-actions">
            <button type="button" onClick={openWizard}>
              <Plus size={18} aria-hidden="true" />
              Add account
            </button>
            <button type="button" onClick={() => setJoinModalOpen(true)}>
              <UsersRound size={18} aria-hidden="true" />
              Join account
            </button>
          </div>
        </section>

        <section className="account-tools" aria-label="Find accounts">
          <label className="account-search">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">Search accounts</span>
            <input
              id="account-search"
              autoComplete="off"
              name="search"
              type="search"
              placeholder="Search accounts"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </label>
          <div className="account-filters" role="group" aria-label="Account type">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                aria-pressed={activeTab === tab.id}
              >
                {tab.label} <span>{tabCounts[tab.id]}</span>
              </button>
            ))}
          </div>
        </section>

        <div key={activeTab}>
          {activeTab === 'all' ? (
            <AccountsListSection
              accounts={allFilteredAccounts}
              archivingId={archivingId}
              currentUserId={user?.id}
              emptyDescription={
                hiddenAccounts.length > 0 && !searchQuery.trim()
                  ? 'Expand Hidden accounts below to view or unhide them.'
                  : searchQuery.trim() ? 'Try another name or account type.' : 'Add your first card, digital wallet, or cash balance to start tracking.'
              }
              emptyTitle={
                hiddenAccounts.length > 0 && !searchQuery.trim()
                  ? 'All accounts are hidden'
                  : 'No Accounts Found'
              }
              loading={loading}
              onArchive={handleArchiveAccount}
              onEdit={openEditModal}
              onLeave={handleLeaveAccount}
              onShare={(account) => setSharingAccount(account)}
              onToggleHidden={handleToggleHidden}
              variant="all"
            />
          ) : activeTab === 'cards' ? (
            <AccountsListSection
              accounts={cardAccounts}
              archivingId={archivingId}
              currentUserId={user?.id}
              emptyDescription="Add your first card to start tracking your finances."
              emptyTitle="No Bank Cards Yet"
              loading={loading}
              onArchive={handleArchiveAccount}
              onEdit={openEditModal}
              onLeave={handleLeaveAccount}
              onShare={(account) => setSharingAccount(account)}
              onToggleHidden={handleToggleHidden}
              variant="card"
            />
          ) : activeTab === 'wallets' ? (
            <AccountsListSection
              accounts={walletAccounts}
              archivingId={archivingId}
              currentUserId={user?.id}
              emptyDescription="Add your first wallet to manage digital funds."
              emptyTitle="No E-Wallets Yet"
              loading={loading}
              onArchive={handleArchiveAccount}
              onEdit={openEditModal}
              onLeave={handleLeaveAccount}
              onShare={(account) => setSharingAccount(account)}
              onToggleHidden={handleToggleHidden}
              variant="wallet"
            />
          ) : activeTab === 'cash' ? (
            <AccountsListSection
              accounts={cashAccounts}
              archivingId={archivingId}
              currentUserId={user?.id}
              emptyDescription="Add a cash balance to track money on hand."
              emptyTitle="No Cash Yet"
              loading={loading}
              onArchive={handleArchiveAccount}
              onEdit={openEditModal}
              onLeave={handleLeaveAccount}
              onShare={(account) => setSharingAccount(account)}
              onToggleHidden={handleToggleHidden}
              variant="cash"
            />
          ) : (
            <AccountsListSection
              accounts={lentAccounts}
              archivingId={archivingId}
              currentUserId={user?.id}
              emptyDescription="Add lent money to track amounts other people owe you."
              emptyTitle="No Lent Money Yet"
              loading={loading}
              onArchive={handleArchiveAccount}
              onEdit={openEditModal}
              onLeave={handleLeaveAccount}
              onShare={(account) => setSharingAccount(account)}
              onToggleHidden={handleToggleHidden}
              variant="lent"
            />
          )}
        </div>

        {hiddenAccounts.length > 0 ? (
          <section className="account-disclosure">
            <button
              type="button"
              aria-expanded={showHidden}
              aria-controls="hidden-accounts"
              onClick={() => setShowHidden((value) => !value)}
              className="account-disclosure-button"
            >
              <span>Hidden accounts ({hiddenAccounts.length})</span>
              <ChevronDown
                className={`h-4 w-4 motion-safe:transition-transform ${showHidden ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {showHidden ? (
              <div id="hidden-accounts" className="pt-4">
                <AccountsListSection
                  accounts={hiddenAccounts}
                  currentUserId={user?.id}
                  emptyDescription=""
                  emptyTitle=""
                  loading={false}
                  onToggleHidden={handleToggleHidden}
                  variant="all"
                />
              </div>
            ) : null}
          </section>
        ) : null}

        {archivedAccounts.length > 0 ? (
          <section className="account-disclosure">
            <button
              type="button"
              aria-expanded={showArchived}
              aria-controls="archived-accounts"
              onClick={() => setShowArchived((value) => !value)}
              className="account-disclosure-button"
            >
              <span>Archived accounts ({archivedAccounts.length})</span>
              <ChevronDown
                className={`h-4 w-4 motion-safe:transition-transform ${showArchived ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {showArchived ? (
              <div id="archived-accounts" className="pt-4">
                <AccountsListSection
                  accounts={archivedAccounts}
                  archivedView
                  archivingId={archiveDeletingId}
                  currentUserId={user?.id}
                  emptyDescription=""
                  emptyTitle=""
                  loading={false}
                  onArchive={handleDeleteArchived}
                  onRestore={handleRestoreArchived}
                  restoringId={archiveRestoringId}
                  variant="all"
                />
              </div>
            ) : null}
          </section>
        ) : null}
      </div>

      {wizardOpen ? (
        <AccountCreationWizard
          hasCashAccount={accounts.some((account) => account.kind === 'cash')}
          saving={saving}
          onClose={closeWizard}
          onCreate={handleCreateAccount}
        />
      ) : null}

      {editingAccount ? (
        <EditAccountModal
          key={editingAccount.id}
          account={editingAccount}
          saving={saving}
          onClose={closeEditModal}
          onUpdate={handleUpdateAccount}
        />
      ) : null}

      {sharingAccount ? (
        <ShareAccountModal
          key={sharingAccount.id}
          account={sharingAccount}
          onClose={() => setSharingAccount(null)}
        />
      ) : null}

      {joinModalOpen ? (
        <JoinAccountModal
          onClose={() => setJoinModalOpen(false)}
          onJoined={() => {
            setJoinModalOpen(false)
            reload()
          }}
        />
      ) : null}
    </>
  )
}
