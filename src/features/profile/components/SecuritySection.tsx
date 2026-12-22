import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, KeyRound } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { FcGoogle } from 'react-icons/fc'

import { fieldError } from '@/shared/ui/fieldStyles'
import { AppButton } from '@/shared/ui/Button'
import { useAuth } from '@/features/auth'
import { alerts } from '@/shared/lib/alert'
import type { ChangePasswordFormValues } from '@/features/profile/model/profile.schema'
import { changePasswordSchema } from '@/features/profile/model/profile.schema'

const higInput = (invalid: boolean) =>
  `h-11 w-full min-w-0 rounded-2xl border pl-4 pr-12 text-sm text-slate-950 placeholder:text-slate-500 transition-[background-color,border-color,box-shadow] focus:outline-none focus:ring-2 dark:text-slate-100 dark:placeholder:text-slate-400 ${
    invalid
      ? 'border-red-500/60 bg-red-500/[0.04] focus:border-red-600 focus:bg-white focus:ring-red-500/20 dark:bg-red-950/20 dark:focus:bg-slate-900'
      : 'border-transparent bg-slate-900/[0.045] hover:bg-slate-900/[0.065] focus:border-pink-600/40 focus:bg-white focus:ring-pink-500/20 dark:bg-white/[0.07] dark:hover:bg-white/[0.1] dark:focus:border-pink-400/40 dark:focus:bg-slate-900'
  }`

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
      <article className="pw-glass-card overflow-hidden rounded-[1.75rem] p-6 sm:p-7">
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-900/[0.045] dark:bg-white/[0.07]">
            <FcGoogle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold tracking-[-0.01em] text-slate-950 dark:text-white">
              OAuth Security
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Your account is protected using Google authentication. Passwords and sign-in credentials are managed entirely by Google.
            </p>
          </div>
        </div>
      </article>
    )
  }

  return (
    <article className="pw-glass-card overflow-hidden rounded-[1.75rem]">
      <form
        onSubmit={handleSubmitPassword(onChangePassword)}
        className="divide-y divide-slate-200/70 dark:divide-slate-800/80"
      >
        <div className="flex items-center gap-3.5 p-6 sm:p-7">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-pink-500/10 text-pink-700 dark:bg-pink-400/15 dark:text-pink-300">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold tracking-[-0.01em] text-slate-950 dark:text-white">
              Change password
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Choose a strong password to keep your financial data protected.
            </p>
          </div>
        </div>

        <div className="grid gap-5 p-6 sm:grid-cols-2 sm:p-7">
          <div className="space-y-1.5">
            <label
              htmlFor="profile-password"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              New password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                id="profile-password"
                autoComplete="new-password"
                aria-invalid={!!passwordErrors.password}
                aria-describedby={passwordErrors.password ? 'profile-password-error' : undefined}
                {...registerPassword('password')}
                className={higInput(!!passwordErrors.password)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-0.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-900/[0.06] focus-visible:outline-2 focus-visible:outline-pink-700 dark:text-slate-300 dark:hover:bg-white/[0.08] dark:focus-visible:outline-pink-300"
                aria-label={showPassword ? 'Hide new password' : 'Show new password'}
                aria-pressed={showPassword}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {passwordErrors.password && (
              <p id="profile-password-error" aria-live="polite" className={fieldError}>
                {passwordErrors.password.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-password-confirm"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Confirm new password
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder="••••••••"
                id="profile-password-confirm"
                autoComplete="new-password"
                aria-invalid={!!passwordErrors.confirm}
                aria-describedby={passwordErrors.confirm ? 'profile-password-confirm-error' : undefined}
                {...registerPassword('confirm')}
                className={higInput(!!passwordErrors.confirm)}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute right-0.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-900/[0.06] focus-visible:outline-2 focus-visible:outline-pink-700 dark:text-slate-300 dark:hover:bg-white/[0.08] dark:focus-visible:outline-pink-300"
                aria-label="Toggle password visibility"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {passwordErrors.confirm && (
              <p id="profile-password-confirm-error" aria-live="polite" className={fieldError}>
                {passwordErrors.confirm.message}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end bg-slate-50/60 px-6 py-4 sm:px-7 dark:bg-slate-950/35">
          <AppButton type="submit" disabled={updatingPassword} className="w-full sm:w-auto">
            {updatingPassword ? 'Changing...' : 'Change password'}
          </AppButton>
        </div>
      </form>
    </article>
  )
}
