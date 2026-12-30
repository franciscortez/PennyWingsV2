import { describe, expect, it } from 'vitest'

import { getDueUrgency } from '@/shared/lib/financialDate'

describe('financial due dates', () => {
  it.each([
    ['2028-02-27', 'overdue', -1],
    ['2028-02-28', 'today', 0],
    ['2028-02-29', 'upcoming', 1],
    ['2028-03-01', 'upcoming', 2],
    ['2028-03-02', 'upcoming', 3],
    ['2028-03-03', 'future', 4],
  ])('classifies %s as %s across leap day', (dueDate, status, days) => {
    expect(getDueUrgency(dueDate, '2028-02-28')).toEqual({ status, days })
  })

  it.each([null, '', '2027-02-29', '2028-02-28T00:00:00Z'])(
    'does not treat %s as a calendar date',
    dueDate => expect(getDueUrgency(dueDate, '2028-02-28')).toBeNull(),
  )
})
