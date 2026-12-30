import { Check } from 'lucide-react'

import { badgeText } from '@/shared/lib/notificationCount'
import './notificationBadge.css'

export function NotificationBadge({ count, allRead = false }: { count: number, allRead?: boolean }) {
  if (count > 0) return <span className="notification-badge" aria-hidden="true">{badgeText(count)}</span>
  return allRead ? <Check className="notification-check" size={16} strokeWidth={3} aria-hidden="true" /> : null
}
