import { badgeText } from '@/shared/lib/notificationCount'
import './notificationBadge.css'

export function NotificationBadge({ count }: { count: number }) {
  return count > 0 ? <span className="notification-badge" aria-hidden="true">{badgeText(count)}</span> : null
}
