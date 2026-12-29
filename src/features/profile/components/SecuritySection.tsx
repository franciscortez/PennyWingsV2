import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { FcGoogle } from 'react-icons/fc'

import { fieldInput, fieldError } from '@/shared/ui/fieldStyles'
import { AppButton } from '@/shared/ui/Button'
import { useAuth } from '@/features/auth'
import { alerts } from '@/shared/lib/alert'
import type { ChangePasswordFormValues } from '@/features/profile/model/profile.schema'
import { changePasswordSchema } from '@/features/profile/model/profile.schema'

export default function SecuritySection() {
  const { user, updatePassword } = useAuth()
  const [updatingPassword, setUpdatingPassword] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const isGoogleUser =
    user?.app_metadata?.provider === 'google' ||
    user?.identities?.some((identity) => identity.provider === 'google')

  const {
    register: registerPassword,
    handleSubmit: handleSubmitPassword,
    formState: { errors: passwordErrors },
    reset: resetPasswordForm,
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      confirm: '',
      password: '',
    },
  })

  const onChangePassword = async (values: ChangePasswordFormValues) => {
    setUpdatingPassword(true)
    const { error } = await updatePassword(values.password)
    setUpdatingPassword(false)

    if (error) {
      alerts.error(error.message)
    } else {
      alerts.success('Password changed successfully.')
      resetPasswordForm()
    }
  }

  if (isGoogleUser) {
    return (
      <article className="profile-panel">
        <h2 className="profile-provider"><FcGoogle aria-hidden="true" />OAuth Security</h2>
        <p className="profile-note">You sign in with Google. Manage your password and sign-in settings in your Google Account.</p>
      </article>
    )
  }

  const fields = [
    { name: 'password', label: 'New password', visible: showPassword, toggle: setShowPassword, id: 'profile-password' },
    { name: 'confirm', label: 'Confirm new password', visible: showConfirmPassword, toggle: setShowConfirmPassword, id: 'profile-password-confirm' },
  ] as const

  return (
    <form className="profile-panel" method="post" aria-labelledby="password-heading" onSubmit={handleSubmitPassword(onChangePassword)}>
      <header>
        <h2 id="password-heading">Change password</h2>
        <p className="profile-note" id="password-hint">Use at least 6 characters.</p>
      </header>
      {fields.map(({ name, label, visible, toggle, id }) => {
        const error = passwordErrors[name]
        const target = name === 'password' ? 'new password' : 'password confirmation'
        return (
          <div key={name} className="profile-field">
            <label htmlFor={id}>{label}</label>
            <div className="profile-password">
              <input
                type={visible ? 'text' : 'password'}
                id={id}
                autoComplete="new-password"
                spellCheck={false}
                autoCapitalize="none"
                aria-invalid={!!error}
                aria-describedby={error ? `${id}-error` : 'password-hint'}
                {...registerPassword(name)}
                className={fieldInput(!!error)}
              />
              <button
                type="button"
                onClick={() => toggle(previous => !previous)}
                aria-label={`${visible ? 'Hide' : 'Show'} ${target}`}
                aria-controls={id}
              >
                {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </button>
            </div>
            {error && <p id={`${id}-error`} aria-live="polite" className={fieldError}>{error.message}</p>}
          </div>
        )
      })}
      <AppButton type="submit" disabled={updatingPassword} className="profile-submit shadow-none">
        {updatingPassword ? 'Changing…' : 'Change password'}
      </AppButton>
    </form>
  )
}
