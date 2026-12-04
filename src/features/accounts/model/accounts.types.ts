export type AccountKind = 'card' | 'wallet' | 'cash' | 'lent'

export type AccountStatus = 'active' | 'archived' | 'deleted'

export type ResourceType = 'bank_card' | 'e_wallet'

export type AccountMemberRole = 'viewer' | 'transactor'

export type AccountAccessRole = 'owner' | AccountMemberRole

export type AccountColor = {
  background: string
  label: string
  text: string
  value: string
}

export type Account = {
  accessRole: AccountAccessRole
  accountIdentifier?: string
  accountType: string
  balance: number
  canManage: boolean
  canTransact: boolean
  color: string
  createdAt: string
  id: string
  isActive: boolean
  isHidden: boolean
  kind: AccountKind
  lastFour?: string
  membershipId?: string
  name: string
  status?: AccountStatus
  textColor: string
  userId: string
}

export type AccountCreateValues = {
  accountIdentifier?: string
  accountType: string
  balance: number
  color: string
  kind: AccountKind
  lastFour?: string
  name: string
  textColor: string
}

export type AccountUpdateValues = Omit<AccountCreateValues, 'balance'>

export type AccountsData = {
  accounts: Account[]
  cardCount: number
  cashCount: number
  lentCount: number
  totalBalance: number
  walletCount: number
}

export const emptyAccountsData: AccountsData = {
  accounts: [],
  cardCount: 0,
  cashCount: 0,
  lentCount: 0,
  totalBalance: 0,
  walletCount: 0,
}
