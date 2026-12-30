export const badgeText = (count: number) => count > 99 ? '99+' : String(count)

export const unreadLabel = (count: number) =>
  count === 0 ? 'Notifications' : `Notifications, ${count.toLocaleString('en-PH')} unread`
