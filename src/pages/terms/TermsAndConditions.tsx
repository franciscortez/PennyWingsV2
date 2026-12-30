import { TermsContentSection, TermsFooterSection, TermsHeroSection } from '@/pages/terms'
import { useTheme } from '@/shared/ui/ThemeProvider'
import '@/styles/public-pages.css'

export default function TermsAndConditions() {
  const { theme } = useTheme()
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
