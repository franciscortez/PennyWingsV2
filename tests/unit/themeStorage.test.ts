import { afterEach, describe, expect, it, vi } from 'vitest'

import { getSavedTheme, saveTheme } from '@/shared/lib/theme'

describe('theme localStorage safety', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns null from getSavedTheme and does not throw in saveTheme when storage fails', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })

    expect(getSavedTheme()).toBeNull()
    expect(() => saveTheme('dark')).not.toThrow()
  })
})
