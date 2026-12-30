import { Monitor, Moon, Sun, type LucideProps } from 'lucide-react'

import type { ThemePreference } from '@/shared/lib/theme'

type AppearanceIconProps = LucideProps & {
  preference: ThemePreference
}

export function AppearanceIcon({ preference, ...props }: AppearanceIconProps) {
  if (preference === 'light') return <Sun {...props} />
  if (preference === 'dark') return <Moon {...props} />
  return <Monitor {...props} />
}
