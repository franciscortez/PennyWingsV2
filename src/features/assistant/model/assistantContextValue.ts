import { createContext } from 'react'

import type { AssistantContextValue } from '@/features/assistant/model/assistant.types'

export const AssistantContext = createContext<AssistantContextValue | null>(null)
