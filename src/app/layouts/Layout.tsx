import { useState, type ReactNode } from 'react'

import { useAuth } from '@/features/auth'
import { useSignOutConfirmation } from '@/features/auth'
import { useSidebarInfo } from '@/features/profile'
import { AssistantWidget } from '@/features/assistant'
import { QuickAddTransaction } from '@/workflows/record-transaction/QuickAddTransaction'
import { useNotifications } from '@/workflows/notifications/useNotifications'
import { NotificationLink } from '@/workflows/notifications/NotificationBell'
import { Sidebar } from '@/app/layouts/Sidebar'
import { ConnectionNotice } from '@/shared/ui/ConnectionNotice'
import { PennyWingsMark } from '@/shared/ui/PennyWingsMark'
import './mobile-header.css'

type LayoutProps = {
  children: ReactNode
}

export default function Layout({ children }: LayoutProps) {
  const { loading, profile, user } = useAuth()
  const handleSignOut = useSignOutConfirmation()
  const sidebarInfo = useSidebarInfo(loading, user?.email, profile)
  const { unreadCount, allRead } = useNotifications(user?.id ?? '')
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    try {
      return localStorage.getItem('sidebarOpen') === 'true'
    } catch {
      return false
    }
  })

  const toggleSidebar = () => {
    const next = !sidebarOpen
    setSidebarOpen(next)
    try {
      localStorage.setItem('sidebarOpen', String(next))
    } catch {
      return
    }
  }

  return (
    <div data-sidebar-expanded={sidebarOpen} className="app-layout min-h-[100dvh] overflow-x-clip bg-paper font-geist text-slate-950 antialiased md:flex dark:bg-slate-950 dark:text-slate-100">
      <a
        href="#main-content"
        tabIndex={0}
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-pink-700 focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to main content
      </a>
      <Sidebar
        onSignOut={handleSignOut}
        onToggleSidebar={toggleSidebar}
        sidebarInfo={sidebarInfo}
        sidebarOpen={sidebarOpen}
        unreadCount={unreadCount}
        allRead={allRead}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="min-w-0 flex-1 md:ml-(--sidebar-width)"
      >
        <header className="mobile-app-header">
          <span className="mobile-brand" aria-hidden="true">
            <PennyWingsMark className="mobile-brand-mark" />
            <span>PennyWings</span>
          </span>
          <NotificationLink unreadCount={unreadCount} allRead={allRead} />
        </header>
        <div className="app-content mx-auto max-w-6xl px-4 py-6 md:px-6 md:py-8 md:pb-8 lg:px-8 xl:px-12">
          <ConnectionNotice />
          {children}
        </div>
      </main>

      <QuickAddTransaction />
      <AssistantWidget />
    </div>
  )
}
