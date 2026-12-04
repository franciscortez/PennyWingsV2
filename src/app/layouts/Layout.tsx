import { useState, type ReactNode } from 'react'

import { useAuth } from '@/features/auth'
import { useSignOutConfirmation } from '@/features/auth'
import { useSidebarInfo } from '@/features/profile'
import { AssistantWidget } from '@/features/assistant'
import { QuickAddTransaction } from '@/workflows/record-transaction/QuickAddTransaction'
import { Sidebar } from '@/app/layouts/Sidebar'
import { ConnectionNotice } from '@/shared/ui/ConnectionNotice'

type LayoutProps = {
  children: ReactNode
}

export default function Layout({ children }: LayoutProps) {
  const { loading, profile, user } = useAuth()
  const handleSignOut = useSignOutConfirmation()
  const sidebarInfo = useSidebarInfo(loading, user?.email, profile)
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    const saved = localStorage.getItem('sidebarOpen')
    return saved === 'true'
  })

  const toggleSidebar = () => {
    setSidebarOpen((current) => {
      const next = !current
      localStorage.setItem('sidebarOpen', String(next))
      return next
    })
  }

  return (
    <div className="app-layout min-h-[100dvh] overflow-x-clip bg-paper font-geist text-slate-950 antialiased md:flex dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        onSignOut={handleSignOut}
        onToggleSidebar={toggleSidebar}
        sidebarInfo={sidebarInfo}
        sidebarOpen={sidebarOpen}
      />

      <main
        className={`min-w-0 flex-1 ${
          sidebarOpen ? 'md:ml-72 xl:ml-80' : 'md:ml-24'
        }`}
      >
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
