import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from 'react'

import {
  applyTheme,
  getSavedTheme,
  getSystemTheme,
  saveTheme,
  type Theme,
} from '@/shared/lib/theme'

type ThemeContextType = {
  theme: Theme
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

const subscribeToSystemTheme = (onChange: () => void) => {
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

const ignoreSystemTheme = () => () => {}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preferredTheme, setPreferredTheme] = useState(getSavedTheme)
  const theme = useSyncExternalStore(
    preferredTheme === null ? subscribeToSystemTheme : ignoreSystemTheme,
    () => preferredTheme ?? getSystemTheme(),
  )

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const toggleTheme = useCallback(() => {
    const next: Theme = theme === 'light' ? 'dark' : 'light'

    saveTheme(next)
    setPreferredTheme(next)
  }, [theme])

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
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
