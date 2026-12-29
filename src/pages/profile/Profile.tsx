import '@/styles/finance.css'
import './profile.css'
import { KeyRound, ShieldAlert, User } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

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

  return (
    <div className="app-design profile-design">
      <h1>Settings</h1>
      <div className="profile-layout">
        <div className="profile-switch" role="group" aria-label="Settings views">
          {settingsTabs.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-controls="settings-content"
              aria-pressed={activeTab === id}
              className={id === 'danger' ? 'profile-risk' : undefined}
            >
              <Icon aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <div id="settings-content">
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
    </div>
  )
}
