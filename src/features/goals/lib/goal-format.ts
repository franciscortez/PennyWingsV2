import { formatDate as formatSharedDate } from '@/shared/lib/date'

export const formatDate = (value: string | null) =>
  formatSharedDate(value, undefined, 'No target date')

export const getDaysLeftLabel = (daysLeft: number | null) => {
  if (daysLeft === null) {
    return 'Flexible'
  }

  if (daysLeft < 0) {
    return 'Past due'
  }

  if (daysLeft === 0) {
    return 'Due today'
  }

  return `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`
}
