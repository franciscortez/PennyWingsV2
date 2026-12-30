export const badgeText = (count: number) => count > 99 ? '99+' : String(count)

export const unreadLabel = (count: number, allRead = false) => {
  if (count > 0) return `Notifications, ${count.toLocaleString('en-PH')} unread`
  return allRead ? 'Notifications, all read' : 'Notifications'
}
