import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'

import {
  applyTheme,
  getSavedTheme,
  getSystemTheme,
  isThemeStorageChange,
  saveTheme,
  type Theme,
  type ThemePreference,
} from '@/shared/lib/theme'

type ThemeContextType = {
  theme: Theme
  preference: ThemePreference
  setPreference: (preference: ThemePreference) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferredTheme] = useState<ThemePreference>(() => getSavedTheme() ?? 'system')
  const staleOverride = useRef<Theme | null | undefined>(undefined)
  const subscribe = useCallback((onChange: () => void) => {
    const query = preference === 'system' ? window.matchMedia('(prefers-color-scheme: dark)') : null
    const reconcile = () => {
      const saved = getSavedTheme()
      if (saved !== staleOverride.current) {
        staleOverride.current = undefined
        setPreferredTheme(saved ?? 'system')
      }
      onChange()
    }
    const onVisible = () => {
      if (!document.hidden) reconcile()
    }
    const onStorage = (event: StorageEvent) => {
      if (isThemeStorageChange(event)) reconcile()
    }
    query?.addEventListener('change', onChange)
    window.addEventListener('storage', onStorage)
    window.addEventListener('pageshow', reconcile)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      query?.removeEventListener('change', onChange)
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('pageshow', reconcile)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [preference])

  const theme = useSyncExternalStore(
    subscribe,
    () => preference === 'system' ? getSystemTheme() : preference,
  )

  useLayoutEffect(() => {
    applyTheme(theme)
  }, [theme])

  const setPreference = useCallback((next: ThemePreference) => {
    staleOverride.current = saveTheme(next) ? undefined : getSavedTheme()
    setPreferredTheme(next)
  }, [])

  const toggleTheme = useCallback(() => {
    setPreference(theme === 'light' ? 'dark' : 'light')
  }, [setPreference, theme])

  return (
    <ThemeContext.Provider value={{ theme, preference, setPreference, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const context = useContext(ThemeContext)
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}
