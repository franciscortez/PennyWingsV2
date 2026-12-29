import type { Account } from '@/features/accounts/model/accounts.types'

import { getAccountCardDesign, getDesignForProvider } from '@/features/accounts/lib/bankCardDesigns'

export type AccountLogo = {
  alt: string
  /** Logo file key: a `BankCardDesign.key`, or `wise`. */
  key: string
  src: string
}

/**
 * Logo URLs keyed by file name, e.g. `maribank` -> `/assets/maribank-xxxx.svg`.
 * Logos are SVG, except where the provider publishes no vector file (Landbank).
 */
const logoUrls: Record<string, string> = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('@/shared/assets/bank-logos/*.{svg,png}', {
      eager: true,
      import: 'default',
      query: '?url',
    }),
  ).map(([path, url]) => [path.replace(/^.*\/(.+)\.(svg|png)$/, '$1'), url]),
)

/** Logos drawn in white or pale colors, which need a dark chip to stay visible. */
export const darkChipKeys: ReadonlySet<string> = new Set(['cimb', 'gotyme', 'maya'])

const WISE_PATTERN = /\bwise\b/i

export function getProviderLogo(provider: string): AccountLogo | null {
  const design = getDesignForProvider(provider)
  if (!design || !logoUrls[design.key]) return null
  return { key: design.key, src: logoUrls[design.key], alt: design.wordmark }
}

/**
 * Resolves the provider logo for a card or e-wallet account. Reuses the card
 * design detection (stored color, then wallet type, then name), with a name
 * fallback for Wise, which has a logo but no card design. Returns null when
 * the account has no provider or the provider has no logo file.
 */
export function getAccountLogo(
  account: Pick<Account, 'accountType' | 'color' | 'kind' | 'name'>,
): AccountLogo | null {
  if (account.kind !== 'card' && account.kind !== 'wallet') return null

  const design = getAccountCardDesign(account)
  const key = design?.key ?? (WISE_PATTERN.test(account.name) ? 'wise' : null)
  const src = key ? logoUrls[key] : undefined
  if (!key || !src) return null

  return { alt: design?.wordmark ?? 'Wise', key, src }
}
