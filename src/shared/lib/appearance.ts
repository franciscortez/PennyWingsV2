import type { Theme, ThemePreference } from '@/shared/lib/theme'

export const appearanceOptions: ReadonlyArray<{
  value: ThemePreference
  label: string
}> = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

export const appearanceLabel = (preference: ThemePreference): string => {
  if (preference === 'light') return 'Light'
  if (preference === 'dark') return 'Dark'
  return 'System'
}

export const appearanceTriggerLabel = (preference: ThemePreference): string =>
  `Appearance: ${appearanceLabel(preference)}`

export const appearanceDescription = (option: ThemePreference, resolvedTheme: Theme): string => {
  if (option === 'system') {
    return `Matches your device (${resolvedTheme === 'dark' ? 'Dark' : 'Light'})`
  }
  if (option === 'light') return 'Always use light appearance'
  return 'Always use dark appearance'
}
