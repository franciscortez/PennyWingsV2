import { TermsContentSection, TermsFooterSection, TermsHeroSection } from '@/pages/terms'
import { usePublicTheme } from '@/shared/hooks/usePublicTheme'
import '@/styles/public-pages.css'

export default function TermsAndConditions() {
  const theme = usePublicTheme()
  return (
    <main className="pw-public" data-theme={theme}>
      <div className="public-width">
        <TermsHeroSection />
        <TermsContentSection />
        <TermsFooterSection />
      </div>
    </main>
  )
}
