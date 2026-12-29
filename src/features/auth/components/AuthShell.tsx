import { ArrowLeft } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { syncThemeColor } from '@/shared/lib/theme'
import { usePublicTheme } from '@/shared/hooks/usePublicTheme'
import type { AuthPanelContent } from '@/features/auth/lib/authContent'
import { ImageSlot } from '@/shared/ui/ImageSlot'
import { landingImages } from '@/shared/config/brandImages'
import { PennyWingsMark } from '@/shared/ui/PennyWingsMark'

import './auth.css'

type AuthShellProps = {
  title: string
  subtitle: string
  panel: AuthPanelContent
  backTo?: string
  backLabel?: string
  children: ReactNode
}

export function AuthShell({
  title,
  subtitle,
  panel,
  backTo = '/',
  backLabel = 'Back to home',
  children,
}: AuthShellProps) {
  const theme = usePublicTheme()
  useEffect(() => {
    document.documentElement.classList.remove('dark')
    document.documentElement.style.colorScheme = 'light'
    syncThemeColor('light')
  }, [])

  const PointList = panel.ordered ? 'ol' : 'ul'

  return (
    <div className={`auth-shell font-geist antialiased ${theme}`}>
      <header className="auth-header">
        <Link to="/" className="auth-brand">
          <PennyWingsMark className="h-8 w-10" />
          PennyWings
        </Link>
        <Link to={backTo} className="auth-back">
          <ArrowLeft size={18} aria-hidden="true" />
          <span className="max-[384px]:sr-only">{backLabel}</span>
        </Link>
      </header>
      <main className="auth-layout">
        <div className="auth-entry">
          <h1 id="auth-title">{title}</h1>
          <p className="auth-subtitle">{subtitle}</p>
          {children}
        </div>
        <aside aria-label="About PennyWings" className="auth-guide">
          <div>
            <ImageSlot image={landingImages.hero} sizes="160px" className="auth-art" />
            <p className="auth-headline">{panel.headline}</p>
            <p>{panel.body}</p>
            <PointList>
              {panel.points.map((point, index) => (
                <li key={point.title}>
                  {panel.ordered && <span aria-hidden="true">{index + 1}</span>}
                  <div>
                    <strong>{point.title}</strong>
                    <p>{point.body}</p>
                  </div>
                </li>
              ))}
            </PointList>
          </div>
        </aside>
      </main>
    </div>
  )
}
