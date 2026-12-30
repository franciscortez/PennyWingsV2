import { Bell } from 'lucide-react'
import { NavLink } from 'react-router'

import { useAuth } from '@/features/auth'
import { NotificationBadge } from '@/shared/ui/NotificationBadge'
import { unreadLabel } from '@/shared/lib/notificationCount'
import { useNotifications } from './useNotifications'
import './notificationBell.css'

export function NotificationBell() {
  const { user } = useAuth()
  const { allRead, unreadCount } = useNotifications(user?.id ?? '')

  return <NotificationLink allRead={allRead} unreadCount={unreadCount} />
}

export function NotificationLink({ allRead, unreadCount }: { allRead: boolean, unreadCount: number }) {
  return (
    <NavLink to="/notifications" className="notification-bell" aria-label={unreadLabel(unreadCount, allRead)}>
      <Bell size={22} strokeWidth={1.8} aria-hidden="true" />
      <NotificationBadge count={unreadCount} allRead={allRead} />
    </NavLink>
  )
}
