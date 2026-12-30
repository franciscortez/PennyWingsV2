import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLayoutEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ThemeProvider, useTheme } from '@/shared/ui/ThemeProvider'
import { applyTheme, getInitialTheme, getSavedTheme, saveTheme } from '@/shared/lib/theme'

type Listener = () => void

// A controllable prefers-color-scheme query so the tests can flip the OS theme.
const installSystemTheme = (initial: 'light' | 'dark') => {
  let dark = initial === 'dark'
  const listeners = new Set<Listener>()
  const original = window.matchMedia

  window.matchMedia = ((query: string) => ({
    get matches() {
      return query === '(prefers-color-scheme: dark)' && dark
    },
    media: query,
    addEventListener: (_: string, listener: Listener) => listeners.add(listener),
    removeEventListener: (_: string, listener: Listener) => listeners.delete(listener),
  })) as unknown as typeof window.matchMedia

  return {
    listenerCount: () => listeners.size,
    setSystemTheme: (next: 'light' | 'dark', notify = true) => {
      dark = next === 'dark'
      if (notify) listeners.forEach((listener) => listener())
    },
    restore: () => {
      window.matchMedia = original
    },
  }
}

function Probe() {
  const { theme, toggleTheme } = useTheme()

  return (
    <button type="button" onClick={toggleTheme}>
      {theme}
    </button>
  )
}

describe('theme persistence and OS following', () => {
  let system: ReturnType<typeof installSystemTheme>

  beforeEach(() => {
    localStorage.clear()
    document.documentElement.classList.remove('dark')
    document.documentElement.style.colorScheme = ''
  })

  afterEach(() => {
    vi.restoreAllMocks()
    system?.restore()
    localStorage.clear()
  })

  it('reads an explicit choice first and the OS otherwise', () => {
    system = installSystemTheme('dark')

    expect(getSavedTheme()).toBeNull()
    expect(getInitialTheme()).toBe('dark')

    saveTheme('light')

    expect(getSavedTheme()).toBe('light')
    expect(getInitialTheme()).toBe('light')
  })

  it('ignores unknown saved values', () => {
    system = installSystemTheme('light')
    localStorage.setItem('theme', 'sepia')

    expect(getSavedTheme()).toBeNull()
    expect(getInitialTheme()).toBe('light')
  })

  it('distinguishes an explicit choice from System even when they look the same', () => {
    system = installSystemTheme('dark')
    localStorage.setItem('theme', 'dark')
    const { result } = renderHook(useTheme, { wrapper: ThemeProvider })

    expect(result.current).toMatchObject({ preference: 'dark', theme: 'dark' })
    act(() => result.current.setPreference('system'))
    expect(result.current).toMatchObject({ preference: 'system', theme: 'dark' })
    expect(localStorage.getItem('theme')).toBeNull()

    act(() => system.setSystemTheme('light'))
    expect(result.current).toMatchObject({ preference: 'system', theme: 'light' })
    expect(localStorage.getItem('theme')).toBeNull()
  })

  it('paints a theme without remembering it', () => {
    system = installSystemTheme('light')

    applyTheme('dark')

    expect(document.documentElement).toHaveClass('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(localStorage.getItem('theme')).toBeNull()
  })

  it('reconciles local changes from another tab, including invalid overrides and clearing storage', () => {
    system = installSystemTheme('dark')
    const { result } = renderHook(useTheme, { wrapper: ThemeProvider })

    localStorage.setItem('theme', 'light')
    act(() => window.dispatchEvent(new StorageEvent('storage', { key: 'theme', storageArea: localStorage, newValue: 'light' })))
    expect(result.current).toMatchObject({ preference: 'light', theme: 'light' })

    localStorage.setItem('theme', 'invalid')
    act(() => window.dispatchEvent(new StorageEvent('storage', { key: 'theme', storageArea: localStorage, newValue: 'invalid' })))
    expect(result.current).toMatchObject({ preference: 'system', theme: 'dark' })
    expect(localStorage.getItem('theme')).toBe('invalid')

    act(() => result.current.setPreference('light'))
    localStorage.clear()
    act(() => window.dispatchEvent(new StorageEvent('storage', { storageArea: localStorage })))
    expect(result.current).toMatchObject({ preference: 'system', theme: 'dark' })
    expect(localStorage.getItem('theme')).toBeNull()
  })

  it('picks up an override changed between first render and subscription', () => {
    system = installSystemTheme('light')
    const { result } = renderHook(() => {
      const appearance = useTheme()
      useLayoutEffect(() => localStorage.setItem('theme', 'dark'), [])
      return appearance
    }, { wrapper: ThemeProvider })

    expect(result.current).toMatchObject({ preference: 'dark', theme: 'dark' })
    expect(document.documentElement).toHaveClass('dark')
  })

  it('catches up with missed storage and OS changes on resume', () => {
    system = installSystemTheme('light')
    const { result } = renderHook(useTheme, { wrapper: ThemeProvider })

    localStorage.setItem('theme', 'dark')
    act(() => window.dispatchEvent(new Event('pageshow')))
    expect(result.current).toMatchObject({ preference: 'dark', theme: 'dark' })

    localStorage.removeItem('theme')
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(result.current).toMatchObject({ preference: 'system', theme: 'light' })

    system.setSystemTheme('dark', false)
    act(() => window.dispatchEvent(new Event('pageshow')))
    expect(result.current).toMatchObject({ preference: 'system', theme: 'dark' })
    expect(localStorage.getItem('theme')).toBeNull()
  })

  it('keeps failed writes and failed removals in memory through resume', () => {
    system = installSystemTheme('light')
    localStorage.setItem('theme', 'dark')
    const { result } = renderHook(useTheme, { wrapper: ThemeProvider })
    const blocked = () => { throw new DOMException('Blocked', 'SecurityError') }
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked)

    act(() => result.current.setPreference('light'))
    act(() => window.dispatchEvent(new Event('pageshow')))
    expect(result.current).toMatchObject({ preference: 'light', theme: 'light' })

    act(() => result.current.setPreference('system'))
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(result.current).toMatchObject({ preference: 'system', theme: 'light' })
    act(() => system.setSystemTheme('dark'))
    expect(result.current).toMatchObject({ preference: 'system', theme: 'dark' })
    expect(localStorage.getItem('theme')).toBe('dark')
  })

  it.each(['theme removal', 'resume', 'storage clear'])('accepts an external reset after a failed write on %s', (reset) => {
    system = installSystemTheme('dark')
    localStorage.setItem(reset === 'storage clear' ? 'other' : 'theme', 'sepia')
    const { result } = renderHook(useTheme, { wrapper: ThemeProvider })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Blocked', 'SecurityError') })

    act(() => result.current.setPreference('light'))
    act(() => window.dispatchEvent(new StorageEvent('storage', { key: 'theme', storageArea: sessionStorage })))
    act(() => window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated', storageArea: localStorage })))
    act(() => window.dispatchEvent(new Event('pageshow')))
    expect(result.current).toMatchObject({ preference: 'light', theme: 'light' })

    localStorage.clear()
    const event = reset === 'resume'
      ? new Event('pageshow')
      : new StorageEvent('storage', { key: reset === 'storage clear' ? null : 'theme', storageArea: localStorage })
    act(() => window.dispatchEvent(event))
    expect(result.current).toMatchObject({ preference: 'system', theme: 'dark' })
    expect(localStorage.getItem('theme')).toBeNull()
  })

  it('follows OS changes while nothing is saved, and never saves them', () => {
    system = installSystemTheme('light')
    render(<ThemeProvider><Probe /></ThemeProvider>)

    expect(screen.getByRole('button')).toHaveTextContent('light')

    act(() => system.setSystemTheme('dark'))

    expect(screen.getByRole('button')).toHaveTextContent('dark')
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('theme')).toBeNull()
  })

  it('reads a system theme change that happens during mounting', () => {
    system = installSystemTheme('dark')

    function ChangeThemeOnMount() {
      useLayoutEffect(() => system.setSystemTheme('light'), [])
      return <Probe />
    }

    render(<ThemeProvider><ChangeThemeOnMount /></ThemeProvider>)

    expect(screen.getByRole('button')).toHaveTextContent('light')
    expect(document.documentElement).not.toHaveClass('dark')
  })

  it('stops following the OS once the user toggles, and saves the choice', async () => {
    const user = userEvent.setup()
    system = installSystemTheme('light')
    render(<ThemeProvider><Probe /></ThemeProvider>)

    await user.click(screen.getByRole('button'))

    expect(screen.getByRole('button')).toHaveTextContent('dark')
    expect(localStorage.getItem('theme')).toBe('dark')
    expect(system.listenerCount()).toBe(0)

    act(() => system.setSystemTheme('light'))

    expect(screen.getByRole('button')).toHaveTextContent('dark')
  })

  it('does not follow the OS when a theme was already saved', () => {
    system = installSystemTheme('light')
    saveTheme('light')
    render(<ThemeProvider><Probe /></ThemeProvider>)

    expect(system.listenerCount()).toBe(0)

    act(() => system.setSystemTheme('dark'))

    expect(screen.getByRole('button')).toHaveTextContent('light')
  })
})
