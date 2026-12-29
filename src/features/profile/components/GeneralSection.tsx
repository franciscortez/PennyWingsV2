import { Check, User } from 'lucide-react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'

import { fieldInput, fieldError } from '@/shared/ui/fieldStyles'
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

function AvatarImage({ url, index }: { url: string; index?: number }) {
  const [failed, setFailed] = useState(false)
  if (!url || failed) {
    return index === undefined ? <User aria-hidden="true" /> : <span>{index + 1}</span>
  }
  return (
    <img
      src={url}
      referrerPolicy="no-referrer"
      alt={index === undefined ? 'Avatar preview' : ''}
      width={72}
      height={72}
      onError={() => setFailed(true)}
    />
  )
}

export default function GeneralSection() {
  const { user, profile, updateProfile, refreshProfile } = useAuth()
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

  if (user && profile === null) {
    return (
      <section className="profile-panel" role="alert">
        <h2>Profile details are unavailable</h2>
        <p>Check your connection and try again to load your saved name and avatar.</p>
        <AppButton
          type="button"
          className="profile-submit shadow-none"
          disabled={updatingProfile}
          onClick={async () => {
            setUpdatingProfile(true)
            try {
              await refreshProfile()
            } finally {
              setUpdatingProfile(false)
            }
          }}
        >
          {updatingProfile ? 'Loading…' : 'Retry profile'}
        </AppButton>
      </section>
    )
  }

  return (
    <form className="profile-editor" aria-label="Profile details" onSubmit={handleSubmitDetails(onUpdateDetails)}>
      <div className="profile-preview">
        <div className="profile-photo">
          <AvatarImage key={selectedAvatarUrl} url={selectedAvatarUrl ?? ''} />
        </div>
        <div>
          <h2>{displayName}</h2>
          {user?.email && <p><span className="sr-only">Email address </span>{user.email}</p>}
        </div>
      </div>
      <div className="profile-panel">
        <div className="profile-field">
          <label htmlFor="profile-name">Full name</label>
          <input
            type="text"
            id="profile-name"
            autoComplete="name"
            aria-invalid={!!detailsErrors.fullName}
            aria-describedby={detailsErrors.fullName ? 'profile-name-error' : 'profile-visibility'}
            {...registerDetails('fullName')}
            className={fieldInput(!!detailsErrors.fullName)}
          />
          {detailsErrors.fullName && (
            <p id="profile-name-error" aria-live="polite" className={fieldError}>
              {detailsErrors.fullName.message}
            </p>
          )}
          <p className="profile-note" id="profile-visibility">
            Your name and avatar appear in shared accounts and activity.
          </p>
        </div>
        <fieldset className="profile-presets">
          <legend>Avatar presets</legend>
          <div>
            {AVATAR_PRESETS.map((url, index) => {
              const selected = selectedAvatarUrl === url
              return (
                <button
                  key={url}
                  type="button"
                  onClick={() => setDetailsValue('avatarUrl', url, { shouldValidate: true })}
                  aria-label={`Choose avatar ${index + 1}`}
                  aria-pressed={selected}
                >
                  <AvatarImage url={url} index={index} />
                  {selected && <span data-selection-check><Check aria-hidden="true" /></span>}
                </button>
              )
            })}
          </div>
        </fieldset>
        <div className="profile-field">
          <label htmlFor="profile-avatar-url">Custom avatar URL</label>
          <input
            type="text"
            placeholder="Paste an image link"
            id="profile-avatar-url"
            autoComplete="off"
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={!!detailsErrors.avatarUrl}
            aria-describedby={detailsErrors.avatarUrl ? 'profile-avatar-url-error' : undefined}
            {...registerDetails('avatarUrl')}
            className={fieldInput(!!detailsErrors.avatarUrl)}
          />
          {detailsErrors.avatarUrl && (
            <p id="profile-avatar-url-error" aria-live="polite" className={fieldError}>
              {detailsErrors.avatarUrl.message}
            </p>
          )}
        </div>
        <AppButton type="submit" disabled={updatingProfile} className="profile-submit shadow-none">
          {updatingProfile ? 'Saving…' : 'Save profile'}
        </AppButton>
      </div>
    </form>
  )
}
