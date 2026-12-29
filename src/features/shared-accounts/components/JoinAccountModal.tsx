import { LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import { AppButton } from '@/shared/ui/Button'
import { fieldError, fieldHint, fieldInput, fieldLabel } from '@/shared/ui/fieldStyles'
import { accountModalPanel } from '@/features/accounts'
import { ModalFrame } from '@/shared/ui/ModalFrame'
import { useAuth } from '@/features/auth'
import { useJoinAccount } from '@/features/shared-accounts/hooks/useJointAccountData'
import { alerts } from '@/shared/lib/alert'
import { joinAccountSchema } from '@/features/accounts/model'
import { getZodErrorMessage } from '@/shared/lib/zodError'
import './joinAccount.css'

type JoinAccountModalProps = {
  onClose: () => void
  onJoined: () => void
}

export function JoinAccountModal({ onClose, onJoined }: JoinAccountModalProps) {
  const { user } = useAuth()
  const { joinAccount, joining } = useJoinAccount(user?.id)
  const [code, setCode] = useState('')
  const [validationError, setValidationError] = useState('')
  const codeRef = useRef<HTMLInputElement>(null)
  const isMountedRef = useRef(true)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (joining) return

    const parseResult = joinAccountSchema.safeParse({ code })
    if (!parseResult.success) {
      setValidationError(getZodErrorMessage(parseResult.error, 'Invalid invitation code.'))
      codeRef.current?.focus()
      return
    }

    const { error } = await joinAccount(parseResult.data.code)

    if (!isMountedRef.current) {
      return
    }

    if (error) {
      alerts.error(error.message)
      return
    }

    alerts.success('You have joined the shared account!')
    onJoined()
  }

  return (
    <ModalFrame
      mobilePresentation="sheet"
      closeLabel="Close join modal"
      onClose={onClose}
      panelClassName={`${accountModalPanel} join-account max-w-md`}
      title="Join Shared Account"
      titleId="join-account-title"
      actions={
        <AppButton
          type="submit"
          form="join-account-form"
          disabled={joining || !code.trim()}
          className="min-h-12 w-full min-w-0 rounded-xl whitespace-normal transition-transform disabled:bg-pink-50 disabled:text-pink-800 disabled:shadow-none disabled:opacity-100 dark:disabled:bg-slate-800 dark:disabled:text-pink-300"
        >
          {joining && <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden="true" />}
          <span aria-live="polite">{joining ? 'Joining…' : 'Join Account'}</span>
        </AppButton>
      }
    >
      <form id="join-account-form" onSubmit={handleSubmit} noValidate aria-busy={joining}>
        <label htmlFor="account-invitation-code" className={`mb-2 block ${fieldLabel}`}>
          Invitation Code
        </label>
        <input
          ref={codeRef}
          id="account-invitation-code"
          name="invitationCode"
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          required
          readOnly={joining}
          aria-invalid={Boolean(validationError)}
          aria-describedby={validationError ? 'account-invitation-error' : 'account-invitation-hint'}
          placeholder="WING-000000"
          value={code}
          onChange={(event) => {
            setCode(event.target.value.toUpperCase())
            setValidationError('')
          }}
          className={fieldInput(Boolean(validationError), 'min-w-0 rounded-xl px-3 text-center font-geist-mono font-medium')}
        />
        {validationError ? (
          <p id="account-invitation-error" role="alert" className={`mt-3 ${fieldError}`}>
            {validationError}
          </p>
        ) : (
          <p id="account-invitation-hint" className={`mt-3 ${fieldHint}`}>
            Type or paste the code from the account owner.
          </p>
        )}
      </form>
    </ModalFrame>
  )
}
