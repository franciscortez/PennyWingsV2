import './sidebar.css'
import { useId, useState } from 'react'
import {
  BarChart3,
  Bell,
  CreditCard,
  History,
  Home,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  Wallet,
} from 'lucide-react'
import { Link, useLocation } from 'react-router'

import { AppButton } from '@/shared/ui/Button'
import { MobileNavigation } from '@/app/layouts/MobileNavigation'
import { SidebarTooltip } from '@/shared/ui/SidebarTooltip'
import { ThemeToggle } from '@/shared/ui/ThemeToggle'
import { PennyWingsMark } from '@/shared/ui/PennyWingsMark'
import { prefetchRoute } from '@/app/router/routePrefetch'
import type { SidebarInfo } from '@/features/profile/model'
import { unreadLabel } from '@/shared/lib/notificationCount'
import { NotificationBadge } from '@/shared/ui/NotificationBadge'
import { profileInitial } from '@/shared/lib/profileInitial'

type SidebarProps = {
  onSignOut: () => void
  onToggleSidebar: () => void
  sidebarInfo: SidebarInfo
  sidebarOpen: boolean
  unreadCount?: number
  allRead?: boolean
}

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: Home },
  { name: 'Accounts', href: '/accounts', icon: CreditCard },
  { name: 'Activity', href: '/transactions', icon: History },
  { name: 'Reports', href: '/reports', icon: BarChart3 },
  { name: 'Payments', href: '/payments', icon: Receipt },
  { name: 'Notifications', href: '/notifications', icon: Bell },
  { name: 'Monitoring', href: '/monitoring', icon: Wallet },
  { name: 'Settings', href: '/profile', icon: Settings },
]

export function Sidebar({
  onSignOut,
  onToggleSidebar,
  sidebarInfo,
  sidebarOpen,
  unreadCount = 0,
  allRead = false,
}: SidebarProps) {
  const location = useLocation()

  return (
    <>
      <DesktopSidebar
        onSignOut={onSignOut}
        onToggleSidebar={onToggleSidebar}
        pathname={location.pathname.replace(/\/+$/, '')}
        sidebarInfo={sidebarInfo}
        sidebarOpen={sidebarOpen}
        unreadCount={unreadCount}
        allRead={allRead}
      />
      <MobileNavigation />
    </>
  )
}

function DesktopSidebar({
  onSignOut,
  onToggleSidebar,
  pathname,
  sidebarInfo,
  sidebarOpen,
  unreadCount,
  allRead,
}: {
  onSignOut: () => void
  onToggleSidebar: () => void
  pathname: string
  sidebarInfo: SidebarInfo
  sidebarOpen: boolean
  unreadCount: number
  allRead: boolean
}) {
  const contentId = useId()
  const ToggleIcon = sidebarOpen ? PanelLeftClose : PanelLeftOpen
  const toggleLabel = sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'

  return (
    <aside
      aria-label="Desktop sidebar"
      data-expanded={sidebarOpen}
      className="desktop-sidebar fixed left-0 top-0 z-40 hidden h-dvh flex-col font-geist md:flex"
    >
      <div className="rail-header">
        {sidebarOpen && (
          <Link
            to="/dashboard"
            className="rail-brand"
            aria-label="PennyWings"
            tabIndex={0}
          >
            <PennyWingsMark className="rail-mark" />
            <span>Penny<wbr />Wings</span>
          </Link>
        )}
        <SidebarTooltip enabled={!sidebarOpen} label={toggleLabel}>
          {(tooltipProps) => (
            <AppButton
              {...tooltipProps}
              type="button"
              onClick={onToggleSidebar}
              size="icon"
              variant="ghost"
              aria-label={toggleLabel}
              aria-expanded={sidebarOpen}
              aria-controls={contentId}
              className="rail-toggle"
            >
              <ToggleIcon size={21} strokeWidth={1.8} aria-hidden="true" />
            </AppButton>
          )}
        </SidebarTooltip>
      </div>

      <div id={contentId} data-sidebar-scroll-region className="rail-body">
        <nav aria-label="Primary desktop navigation" className="rail-links">
          {navigation.map((item) => (
            <SidebarLink key={item.name} item={item} active={pathname === item.href} expanded={sidebarOpen}
              unreadCount={item.href === '/notifications' ? unreadCount : 0}
              allRead={item.href === '/notifications' && allRead} />
          ))}
        </nav>

        <div className="rail-footer">
          <SidebarProfile expanded={sidebarOpen} info={sidebarInfo} />
          <ThemeToggle expanded={sidebarOpen} />
          <SidebarTooltip enabled={!sidebarOpen} label="Sign out">
            {(tooltipProps) => (
              <AppButton
                {...tooltipProps}
                type="button"
                onClick={onSignOut}
                variant="danger"
                aria-label="Sign out"
                aria-haspopup="dialog"
                className="sign-out-button"
              >
                <LogOut size={20} strokeWidth={1.8} aria-hidden="true" />
                {sidebarOpen && <span>Sign out</span>}
              </AppButton>
            )}
          </SidebarTooltip>
        </div>
      </div>
    </aside>
  )
}

function SidebarLink({
  active,
  expanded,
  item,
  unreadCount,
  allRead,
}: {
  active: boolean
  expanded: boolean
  item: (typeof navigation)[number]
  unreadCount: number
  allRead: boolean
}) {
  const Icon = item.icon
  const label = item.href === '/notifications' ? unreadLabel(unreadCount, allRead) : item.name

  return (
    <SidebarTooltip enabled={!expanded} label={label}>
      {(tooltipProps) => (
        <Link
          {...tooltipProps}
          to={item.href}
          onFocus={() => prefetchRoute(item.href)}
          onPointerEnter={() => prefetchRoute(item.href)}
          onTouchStart={() => prefetchRoute(item.href)}
          aria-label={label}
          aria-current={active ? 'page' : undefined}
          tabIndex={0}
          className="rail-link"
        >
          <Icon size={21} strokeWidth={active ? 2.25 : 1.8} aria-hidden="true" />
          {expanded && <span>{item.name}</span>}
          <NotificationBadge count={unreadCount} allRead={allRead} />
        </Link>
      )}
    </SidebarTooltip>
  )
}

function SidebarProfile({ expanded, info }: { expanded: boolean; info: SidebarInfo }) {
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null)
  const initial = profileInitial(info.displayName)

  return (
    <SidebarTooltip enabled={!expanded} label="Settings">
      {(tooltipProps) => (
        <Link
          {...tooltipProps}
          to="/profile"
          onFocus={() => prefetchRoute('/profile')}
          onPointerEnter={() => prefetchRoute('/profile')}
          onTouchStart={() => prefetchRoute('/profile')}
          aria-label={info.loading ? 'Settings, loading profile' : `Settings for ${info.displayName}`}
          aria-busy={info.loading}
          tabIndex={0}
          className="rail-profile"
        >
          <span className="rail-avatar" aria-hidden="true">
            {info.loading ? (
              <span className="rail-placeholder" />
            ) : info.avatarUrl && info.avatarUrl !== failedAvatar ? (
              <img src={info.avatarUrl} alt="" width={36} height={36} className="size-full object-cover" onError={() => setFailedAvatar(info.avatarUrl)} />
            ) : initial}
          </span>
          {expanded && (
            <span className="rail-identity">
              <span dir="auto">
                {info.loading ? 'Loading profile' : info.displayName}
              </span>
              {!info.loading && info.email && (
                <span className="rail-email" dir="auto">{info.email}</span>
              )}
            </span>
          )}
        </Link>
      )}
    </SidebarTooltip>
  )
}
