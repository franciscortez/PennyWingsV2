import { PageHeader } from '@/shared/ui'
import { KeyRound, ShieldAlert, User } from 'lucide-react'
import { useCallback, useEffect, useState, type CSSProperties } from 'react'

import { useAuth } from '@/features/auth'
import { consumePendingGoogleDeletion } from '@/features/auth'
import { alerts } from '@/shared/lib/alert'
import { DangerSection, GeneralSection, SecuritySection } from '@/features/profile'
import { useDeleteUserData } from '@/workflows/user-data/useDeleteUserData'

type TabType = 'general' | 'security' | 'danger'

const settingsTabs = [
  { id: 'general', label: 'General', icon: User },
  { id: 'security', label: 'Security', icon: KeyRound },
  { id: 'danger', label: 'Danger', icon: ShieldAlert },
] as const

export default function ProfilePage() {
  const { user } = useAuth()
  const deleteAllUserData = useDeleteUserData()
  const [googleReauthenticationStatus] = useState(() =>
    user ? consumePendingGoogleDeletion(user) : 'none',
  )
  const [activeTab, setActiveTab] = useState<TabType>(() =>
    googleReauthenticationStatus === 'valid' ? 'danger' : 'general',
  )
  const [googleReauthenticationComplete, setGoogleReauthenticationComplete] =
    useState(googleReauthenticationStatus === 'valid')

  useEffect(() => {
    if (googleReauthenticationStatus === 'expired') {
      void alerts.warning(
        'Google verification expired. Start account deletion again.',
      )
    } else if (googleReauthenticationStatus === 'user-mismatch') {
      void alerts.error(
        'Google account did not match. Account deletion was canceled.',
      )
    } else if (googleReauthenticationStatus === 'not-completed') {
      void alerts.warning(
        'Google verification was not completed. Account deletion was canceled.',
      )
    }
  }, [googleReauthenticationStatus])

  const handleGoogleReauthenticationHandled = useCallback(() => {
    setGoogleReauthenticationComplete(false)
  }, [])

  const activeTabIndex = Math.max(
    0,
    settingsTabs.findIndex((tab) => tab.id === activeTab),
  )

  return (
    <div className="app-design min-w-0 space-y-6">
      <PageHeader
        title="Settings"
        description="Update your display name, avatar, and account security."
      />

      <div
        className="relative grid w-full max-w-md grid-cols-3 rounded-full bg-slate-900/[0.045] p-1 dark:bg-white/[0.07]"
        aria-label="Settings views"
        style={{ '--settings-tab-index': activeTabIndex } as CSSProperties}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full bg-white shadow-[0_1px_3px_rgb(15_23_42/0.12),0_1px_2px_rgb(15_23_42/0.06)] transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none dark:bg-slate-800 dark:shadow-none"
          style={{ transform: 'translateX(calc(var(--settings-tab-index) * 100%))' }}
        />
        {settingsTabs.map((tab) => {
          const selected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={selected}
              className={`relative z-10 flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-colors active:scale-[0.98] motion-reduce:transform-none sm:text-sm ${
                selected
                  ? tab.id === 'danger'
                    ? 'text-red-700 dark:text-red-300'
                    : 'text-slate-950 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <tab.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      <div className="min-w-0 max-w-3xl">
        {activeTab === 'general' && <GeneralSection />}
        {activeTab === 'security' && <SecuritySection />}
        {activeTab === 'danger' && (
          <DangerSection
            googleReauthenticationComplete={googleReauthenticationComplete}
            onGoogleReauthenticationHandled={
              handleGoogleReauthenticationHandled
            }
            onDeleteAllData={deleteAllUserData}
          />
        )}
      </div>
    </div>
  )
}
