import { Check, Copy, Trash2, UserMinus } from 'lucide-react'
import { useState } from 'react'

import { AppButton } from '@/shared/ui/Button'
import { profileInitial } from '@/shared/lib/profileInitial'
import { accountModalPanel } from '@/features/accounts'
import './accountSharing.css'
import { ModalFrame } from '@/shared/ui/ModalFrame'
import { useAuth } from '@/features/auth'
import { useJointAccountData } from '@/features/shared-accounts/hooks/useJointAccountData'
import { alerts } from '@/shared/lib/alert'
import { formatDate, formatTime } from '@/shared/lib/date'
import type { Account, AccountMemberRole, ResourceType } from '@/features/accounts/model'

type ShareAccountModalProps = {
  account: Account
  onClose: () => void
}

const getResourceType = (account: Account): ResourceType =>
  account.kind === 'card' ? 'bank_card' : 'e_wallet'

const roleLabels = { viewer: 'View only', transactor: 'Can transact' }

function AccessOptions({ label, value, busy, onChange }: {
  label: string
  value: AccountMemberRole
  busy: boolean
  onChange: (role: AccountMemberRole) => void
}) {
  return (
    <div role="group" aria-label={label} aria-busy={busy} className="share-access">
      {(['viewer', 'transactor'] as const).map(role => (
        <button
          type="button"
          key={role}
          aria-pressed={value === role}
          disabled={busy}
          onClick={() => { if (value !== role) onChange(role) }}
        >
          {value === role && <Check size={16} strokeWidth={2.5} aria-hidden="true" />}
          <span>{roleLabels[role]}</span>
        </button>
      ))}
    </div>
  )
}

function LoadingRows({ label }: { label: string }) {
  return (
    <div role="status" className="h-12 rounded-xl bg-slate-100 motion-safe:animate-pulse dark:bg-slate-800">
      <span className="sr-only">{label}</span>
    </div>
  )
}

function LoadFailure({ label, cached, retry }: {
  label: string
  cached: boolean
  retry: () => Promise<unknown>
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="share-caption" role="status">
        {cached ? `Unable to refresh ${label}. Showing saved data.` : `Unable to load ${label}.`}
      </p>
      <AppButton
        type="button"
        variant="secondary"
        size="sm"
        className="min-h-11 rounded-xl"
        aria-label={`Retry ${label}`}
        onClick={() => void retry()}
      >
        Retry
      </AppButton>
    </div>
  )
}

export function ShareAccountModal({ account, onClose }: ShareAccountModalProps) {
  const { user } = useAuth()
  const resourceType = getResourceType(account)
  const [generatedCode, setGeneratedCode] = useState<string | null>(null)
  const [inviteRole, setInviteRole] = useState<AccountMemberRole>('viewer')

  const {
    generating,
    generateInviteCode,
    invites,
    invitesFailed,
    invitesLoading,
    members,
    membersFailed,
    membersLoading,
    removeMember,
    retryInvites,
    retryMembers,
    revokeInvite,
    updateMemberRole,
    updatingMemberId,
  } = useJointAccountData({
    enabled: true,
    resourceId: account.id,
    resourceType,
    userId: user?.id,
  })

  const handleGenerateCode = async () => {
    const { code, error } = await generateInviteCode(inviteRole)

    if (error) {
      alerts.error(error.message)
      return
    }

    setGeneratedCode(code)
  }

  const handleInviteRoleChange = (role: AccountMemberRole) => {
    setInviteRole(role)
    setGeneratedCode(null)
  }

  const handleMemberRoleChange = async (
    membershipId: string,
    role: AccountMemberRole,
  ) => {
    const { error } = await updateMemberRole(membershipId, role)

    if (error) {
      alerts.error(error.message)
    } else {
      alerts.success('Member access updated.')
    }
  }

  const handleCopyCode = async () => {
    if (!generatedCode) return

    try {
      await navigator.clipboard.writeText(generatedCode)
      alerts.success('Code copied to clipboard.')
    } catch {
      alerts.error('Unable to copy. Please copy manually.')
    }
  }

  const handleRevoke = async (inviteId: string) => {
    const confirmed = await alerts.confirmDelete(
      'Invitation',
      'Anyone with this code will need a new invitation to join.',
      'Revoke invitation',
      'Revoke invitation?',
    )

    if (!confirmed) return

    const { error } = await revokeInvite(inviteId)

    if (error) {
      alerts.error(error.message)
    } else {
      setGeneratedCode(current => current === generatedCode ? null : current)
      alerts.success('Invitation revoked.')
    }
  }

  const handleKickMember = async (membershipId: string, memberName: string) => {
    const confirmed = await alerts.confirmDelete(
      'Member',
      `${memberName || 'This member'} will lose access to “${account.name}”.`,
      'Remove member',
      'Remove member?',
    )

    if (!confirmed) return

    const { error } = await removeMember(membershipId)

    if (error) {
      alerts.error(error.message)
    } else {
      alerts.success('Member removed.')
    }
  }

  return (
    <ModalFrame
      mobilePresentation="sheet"
      closeLabel="Close share modal"
      description={account.name}
      onClose={onClose}
      panelClassName={`${accountModalPanel} account-sharing max-w-lg`}
      title="Share Account"
      titleId="share-account-title"
    >
      <section>
        <h3>Invitation Code</h3>
        <AccessOptions
          label="Invitation access"
          busy={generating}
          value={inviteRole}
          onChange={handleInviteRoleChange}
        />
        <p className="share-caption">Codes expire after 1 hour and can only be used once.</p>
        {generatedCode && (
          <div className="share-code">
            <output>{generatedCode}</output>
            <AppButton
              type="button"
              onClick={handleCopyCode}
              className="h-11 w-11 shrink-0 rounded-xl"
              size="icon"
              variant="secondary"
              aria-label="Copy code"
            >
              <Copy size={19} aria-hidden="true" />
            </AppButton>
          </div>
        )}
        <AppButton
          type="button"
          onClick={handleGenerateCode}
          disabled={generating}
          variant={generatedCode ? 'secondary' : 'primary'}
          className="w-full min-w-0 whitespace-normal rounded-xl shadow-none transition-transform"
        >
          {generating ? 'Generating...' : generatedCode ? 'Generate New Code' : 'Generate Invite Code'}
        </AppButton>
      </section>

      <section>
        <h3>Members{!membersLoading && !membersFailed && <span> ({members.length})</span>}</h3>
        {membersFailed && <LoadFailure label="members" cached={members.length > 0} retry={retryMembers} />}
        {membersLoading ? (
          <LoadingRows label="Loading members" />
        ) : members.length === 0 ? (
          !membersFailed && <p className="share-caption">No members yet. Share an invite code to get started.</p>
        ) : (
          <ul>
            {members.map(member => {
              const name = member.fullName?.trim() || 'Unknown User'
              const busy = updatingMemberId === member.id
              return (
                <li key={member.id}>
                  <div className="share-identity">
                    <span className="share-avatar" aria-hidden="true">{profileInitial(name)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{name}</p>
                      <p className="share-caption">Joined {formatDate(member.joinedAt)}</p>
                    </div>
                    <AppButton
                      type="button"
                      onClick={() => handleKickMember(member.id, member.fullName ?? '')}
                      size="icon"
                      variant="danger"
                      disabled={busy}
                      className="h-11 w-11 shrink-0"
                      aria-label={`Remove ${member.fullName || 'member'}`}
                    >
                      <UserMinus size={19} aria-hidden="true" />
                    </AppButton>
                  </div>
                  <AccessOptions
                    label={`Access for ${member.fullName || 'member'}`}
                    value={member.role}
                    busy={busy}
                    onChange={role => void handleMemberRoleChange(member.id, role)}
                  />
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section>
        <h3>Pending Invitations{!invitesLoading && !invitesFailed && <span> ({invites.length})</span>}</h3>
        {invitesFailed && <LoadFailure label="invitations" cached={invites.length > 0} retry={retryInvites} />}
        {invitesLoading ? (
          <LoadingRows label="Loading invitations" />
        ) : invites.length === 0 ? (
          !invitesFailed && <p className="share-caption">No pending invitations.</p>
        ) : (
          <ul>
            {invites.map(invite => (
              <li key={invite.id}>
                <div className="share-identity">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{roleLabels[invite.role]}</p>
                    <p className="share-caption" id={`expiry-${invite.id}`}>
                      Expires {formatDate(invite.expiresAt)} at {formatTime(invite.expiresAt)}
                    </p>
                  </div>
                  <AppButton
                    type="button"
                    onClick={() => handleRevoke(invite.id)}
                    size="icon"
                    variant="danger"
                    className="h-11 w-11 shrink-0"
                    aria-label="Revoke invitation"
                    aria-describedby={`expiry-${invite.id}`}
                  >
                    <Trash2 size={19} aria-hidden="true" />
                  </AppButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </ModalFrame>
  )
}
