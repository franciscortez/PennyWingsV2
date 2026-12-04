// Shared constants for the public landing page (`src/pages/home/Home.tsx`).
//
// Everything here is presentation-only. The landing never reads Supabase; the
// product previews use the local mock figures below so the page renders the
// same for every visitor and never exposes real financial data.

/* ─── Actions ──────────────────────────────────────────────────────────────
   Shared with the auth pages; see `src/shared/config/brandActions.ts`. */

export { primaryAction, secondaryAction } from '@/shared/config/brandActions'

export const sectionIds = {
  features: 'features',
  sharing: 'sharing',
  security: 'security',
  faq: 'faq',
} as const

export const navLinks = [
  { href: `#${sectionIds.features}`, label: 'Features' },
  { href: `#${sectionIds.sharing}`, label: 'Sharing' },
  { href: `#${sectionIds.security}`, label: 'Security' },
  { href: `#${sectionIds.faq}`, label: 'FAQ' },
]
