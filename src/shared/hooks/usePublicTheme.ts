import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { getSavedTheme, type Theme } from '@/shared/lib/theme'

export function usePublicTheme(): Theme {
  const dark = useMediaQuery('(prefers-color-scheme: dark)')
  return getSavedTheme() ?? (dark ? 'dark' : 'light')
}
