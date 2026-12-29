import type { ReactNode } from 'react'

import { darkChipKeys, type AccountLogo } from '@/features/accounts/lib/bankLogos'

export type AccountLogoChipProps = {
  compact?: boolean
  fallback: ReactNode
  logo: AccountLogo | null
}

export function AccountLogoChip({ compact = false, fallback, logo }: AccountLogoChipProps) {
  const size = compact ? 'h-8 w-[60px] rounded-lg p-1' : 'h-10 w-14 rounded-xl border p-1.5'
  if (logo) {
    const tone = darkChipKeys.has(logo.key)
      ? 'border-slate-700 bg-slate-900'
      : 'border-slate-200 bg-white dark:border-slate-600'

    return (
      <span
        className={`flex shrink-0 items-center justify-center ${size} ${tone}`}
      >
        <img
          src={logo.src}
          alt=""
          aria-hidden="true"
          data-logo={logo.key}
          decoding="async"
          className="max-h-full max-w-full object-contain"
        />
      </span>
    )
  }

  return (
    <span className={`flex shrink-0 items-center justify-center ${compact ? 'size-8' : 'w-14'}`}>
      {fallback}
    </span>
  )
}
