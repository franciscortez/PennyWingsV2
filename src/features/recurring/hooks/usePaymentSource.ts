import { useState } from 'react'

import type { RecurringOptions } from './useRecurringOptions'

type SourceIds = { cardId: string | null, walletId: string | null }
export type SourceChoice = { id: string, card: boolean } | null

export function usePaymentSource({ accounts, sources }: RecurringOptions, initial?: SourceIds) {
  const [choice, setChoice] = useState<SourceChoice>(() => {
    const id = initial?.cardId ?? initial?.walletId
    return id ? { id, card: Boolean(initial?.cardId) } : null
  })
  const selected = sources.find(account => account.id === choice?.id && (account.kind === 'card') === choice.card)

  return {
    choice,
    setChoice,
    selected,
    unavailable: Boolean(choice && (accounts.isError || (accounts.isSuccess && !selected))),
    ids: {
      cardId: selected?.kind === 'card' ? selected.id : null,
      walletId: selected && selected.kind !== 'card' ? selected.id : null,
    },
  }
}
