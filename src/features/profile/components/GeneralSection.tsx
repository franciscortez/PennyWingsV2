import { Check, Image as ImageIcon, User } from 'lucide-react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'

import { fieldError } from '@/shared/ui/fieldStyles'
import { AppButton } from '@/shared/ui/Button'
import { useAuth } from '@/features/auth'
import { alerts } from '@/shared/lib/alert'
import type { ProfileDetailsFormValues } from '@/features/profile/model/profile.schema'
import { profileDetailsSchema } from '@/features/profile/model/profile.schema'

const AVATAR_PRESETS = [
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Boots',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Tigger',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Buster',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Milo',
]

const higInput = (invalid: boolean, extra = '') =>
  `h-11 w-full min-w-0 rounded-2xl border px-4 text-sm text-slate-950 placeholder:text-slate-500 transition-[background-color,border-color,box-shadow] focus:outline-none focus:ring-2 dark:text-slate-100 dark:placeholder:text-slate-400 ${
    invalid
      ? 'border-red-500/60 bg-red-500/[0.04] focus:border-red-600 focus:bg-white focus:ring-red-500/20 dark:bg-red-950/20 dark:focus:bg-slate-900'
      : 'border-transparent bg-slate-900/[0.045] hover:bg-slate-900/[0.065] focus:border-pink-600/40 focus:bg-white focus:ring-pink-500/20 dark:bg-white/[0.07] dark:hover:bg-white/[0.1] dark:focus:border-pink-400/40 dark:focus:bg-slate-900'
  } ${extra}`

export default function GeneralSection() {
  const { user, profile, updateProfile } = useAuth()
  const [updatingProfile, setUpdatingProfile] = useState(false)

  const {
    register: registerDetails,
    handleSubmit: handleSubmitDetails,
    setValue: setDetailsValue,
    watch: watchDetails,
    formState: { errors: detailsErrors },
    reset: resetDetails,
  } = useForm<ProfileDetailsFormValues>({
    resolver: zodResolver(profileDetailsSchema),
    defaultValues: {
      avatarUrl: '',
      fullName: '',
    },
  })

  useEffect(() => {
    if (profile) {
      resetDetails({
        avatarUrl: profile.avatar_url ?? '',
        fullName: profile.full_name ?? '',
      })
    }
  }, [profile, resetDetails])

  // eslint-disable-next-line react-hooks/incompatible-library
  const selectedAvatarUrl = watchDetails('avatarUrl')
  const displayName = watchDetails('fullName') || profile?.full_name || 'Your Profile'

  const onUpdateDetails = async (values: ProfileDetailsFormValues) => {
    setUpdatingProfile(true)
    const { error } = await updateProfile({
      avatar_url: values.avatarUrl || null,
      full_name: values.fullName,
    })
    setUpdatingProfile(false)

    if (error) {
      alerts.error(error.message)
    } else {
      alerts.success('Profile details updated successfully.')
    }
  }

  return (
    <article className="pw-glass-card overflow-hidden rounded-[1.75rem]">
      <form onSubmit={handleSubmitDetails(onUpdateDetails)} className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
        <div className="flex flex-col items-center gap-5 p-6 text-center sm:flex-row sm:p-7 sm:text-left">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[1.5rem] bg-pink-500/10 text-pink-700 ring-1 ring-pink-200/70 dark:bg-pink-400/15 dark:text-pink-300 dark:ring-slate-700">
            {selectedAvatarUrl ? (
              <img
                src={selectedAvatarUrl}
                alt="Avatar preview"
                width={80}
                height={80}
                className="h-full w-full object-cover"
              />
            ) : (
              <User className="h-9 w-9" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl font-semibold tracking-[-0.02em] text-slate-950 dark:text-white">
              {displayName}
            </h2>
            <p className="mt-0.5 truncate text-sm text-slate-600 dark:text-slate-400">
              {user?.email || 'Choose a preset avatar or paste a custom image URL.'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Your avatar and display name appear across shared accounts and activity.
            </p>
          </div>
        </div>

        <div className="space-y-3 p-6 sm:p-7">
          <p
            id="avatar-presets-label"
            className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400"
          >
            Avatar presets
          </p>
          <div
            role="group"
            aria-labelledby="avatar-presets-label"
            className="grid grid-cols-[repeat(auto-fit,minmax(3.5rem,1fr))] gap-3"
          >
            {AVATAR_PRESETS.map((url, i) => {
              const selected = selectedAvatarUrl === url
              return (
                <button
                  key={url}
                  type="button"
                  onClick={() => setDetailsValue('avatarUrl', url)}
                  aria-label={`Choose avatar ${i + 1}`}
                  aria-pressed={selected}
                  className={`relative min-h-14 aspect-square rounded-2xl bg-pink-50/70 transition-[transform,box-shadow] duration-150 active:scale-[0.96] motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-700 dark:bg-slate-800 dark:focus-visible:outline-pink-300 ${
                    selected
                      ? 'ring-2 ring-pink-700 ring-offset-2 ring-offset-white dark:ring-pink-400 dark:ring-offset-slate-900'
                      : 'ring-1 ring-slate-200/80 hover:ring-pink-400/70 dark:ring-slate-700/80 dark:hover:ring-pink-400/60'
                  }`}
                >
                  <img
                    src={url}
                    alt={`Preset ${i + 1}`}
                    width={112}
                    height={112}
                    className="h-full w-full rounded-2xl object-cover"
                  />
                  {selected ? (
                    <span
                      data-selection-check
                      className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-pink-700 text-white shadow-sm dark:bg-pink-400 dark:text-slate-950"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-5 p-6 sm:p-7">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Full name
              </label>
              <input
                type="text"
                placeholder="Display Name"
                id="profile-name"
                autoComplete="name"
                aria-invalid={!!detailsErrors.fullName}
                aria-describedby={detailsErrors.fullName ? 'profile-name-error' : undefined}
                {...registerDetails('fullName')}
                className={higInput(!!detailsErrors.fullName)}
              />
              {detailsErrors.fullName && (
                <p id="profile-name-error" aria-live="polite" className={fieldError}>
                  {detailsErrors.fullName.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Email address
              </label>
              <input
                id="profile-email"
                name="email"
                autoComplete="email"
                spellCheck={false}
                type="email"
                disabled
                value={user?.email || ''}
                className={higInput(false, 'cursor-not-allowed opacity-70')}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="profile-avatar-url"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Custom avatar URL
              </label>
              <span className="flex items-center gap-1 text-xs font-medium text-pink-700 dark:text-pink-300">
                <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" /> Image URL
              </span>
            </div>
            <input
              type="text"
              placeholder="https://example.com/avatar.jpg"
              id="profile-avatar-url"
              autoComplete="off"
              inputMode="url"
              spellCheck={false}
              aria-invalid={!!detailsErrors.avatarUrl}
              aria-describedby={detailsErrors.avatarUrl ? 'profile-avatar-url-error' : undefined}
              {...registerDetails('avatarUrl')}
              className={higInput(!!detailsErrors.avatarUrl)}
            />
            {detailsErrors.avatarUrl && (
              <p id="profile-avatar-url-error" aria-live="polite" className={fieldError}>
                {detailsErrors.avatarUrl.message}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end bg-slate-50/60 px-6 py-4 sm:px-7 dark:bg-slate-950/35">
          <AppButton type="submit" disabled={updatingProfile} className="w-full sm:w-auto">
            {updatingProfile ? 'Saving...' : 'Save profile'}
          </AppButton>
        </div>
      </form>
    </article>
  )
}
