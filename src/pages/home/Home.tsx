import { MotionConfig } from 'motion/react'

import {
  AssistantSection,
  BentoSection,
  CtaSection,
  FaqSection,
  FooterSection,
  HeroSection,
  IntegritySection,
  LandingNav,
  ProofStrip,
  SharingSection,
} from '@/pages/home'

export default function Home() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen overflow-x-clip bg-paper font-geist text-slate-950 antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-pink-700 focus:px-4 focus:py-2 focus:text-white"
        >
          Skip to main content
        </a>
        <LandingNav />
        <main id="main-content" tabIndex={-1}>
          <HeroSection />
          <ProofStrip />
          <BentoSection />
          <SharingSection />
          <IntegritySection />
          <AssistantSection />
          <FaqSection />
          <CtaSection />
        </main>
        <FooterSection />
      </div>
    </MotionConfig>
  )
}
