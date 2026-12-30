import { Bell } from 'lucide-react'
import { Link } from 'react-router'

import { useAuth } from '@/features/auth'
import { NotificationBadge } from '@/shared/ui/NotificationBadge'
import { unreadLabel } from '@/shared/lib/notificationCount'
import { useNotifications } from './useNotifications'
import './notificationBell.css'

export function NotificationBell() {
  const { user } = useAuth()
  const { unreadCount } = useNotifications(user?.id ?? '')

  return (
    <Link to="/notifications" tabIndex={0} className="notification-bell" aria-label={unreadLabel(unreadCount)}>
      <Bell size={22} strokeWidth={1.8} aria-hidden="true" />
      <NotificationBadge count={unreadCount} />
    </Link>
  )
}
