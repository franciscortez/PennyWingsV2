import type { AccountMemberRole, ResourceType } from '@/features/accounts/model'

export type AccountMember = {
  fullName: string | null
  id: string
  invitedBy: string
  joinedAt: string
  resourceId: string
  resourceType: ResourceType
  role: AccountMemberRole
  userId: string
}

export type AccountInvite = {
  acceptedAt: string | null
  acceptedBy: string | null
  createdAt: string
  expiresAt: string
  id: string
  ownerId: string
  resourceId: string
  resourceType: ResourceType
  role: AccountMemberRole
  revokedAt: string | null
}
