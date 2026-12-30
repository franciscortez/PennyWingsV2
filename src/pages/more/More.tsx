import '@/styles/finance.css'
import './more.css'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Bot, CalendarSync, ChevronRight, Download, LogOut, Moon, Receipt, Sun, Wallet } from 'lucide-react'
import { Link } from 'react-router'

import { useTheme } from '@/shared/ui/ThemeProvider'
import { useAuth } from '@/features/auth'
import { useAssistant } from '@/features/assistant'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { useSidebarInfo } from '@/features/profile'
import { useSignOutConfirmation } from '@/features/auth'
import { tabDestination } from '@/shared/config/navigation-state'

import { profileInitial } from '@/shared/lib/profileInitial'

const tools = [
  { name: 'Debts', href: '/debts', icon: Receipt },
  { name: 'Recurring payments', href: '/recurring', icon: CalendarSync },
  { name: 'Monitoring', href: '/monitoring', icon: Wallet },
]

export default function More({ prefetchRoute }: { prefetchRoute: (path: string) => void }) {
  const { loading, profile, user } = useAuth()
  const info = useSidebarInfo(loading, user?.email, profile)
  const { theme, toggleTheme } = useTheme()
  const { openAssistant } = useAssistant()
  const signOut = useSignOutConfirmation()
  const standalone = useMediaQuery('(display-mode: standalone)') || ('standalone' in navigator && navigator.standalone === true)
  const heading = useRef<HTMLHeadingElement>(null)
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null)
  const name = info.displayName.trim() || 'PennyWings User'
  const initial = profileInitial(name)

  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])

  return (
    <div
      className="more-page"
      onFocus={event => {
        if (event.target.matches('.more-row:focus-visible')) {
          event.target.scrollIntoView?.({ block: 'nearest', behavior: 'instant' })
        }
      }}
    >
      <h1 ref={heading} tabIndex={-1}>More</h1>

      <Link to="/profile" tabIndex={0} className="more-profile more-row"
        onFocus={() => prefetchRoute('/profile')} onPointerEnter={() => prefetchRoute('/profile')} onTouchStart={() => prefetchRoute('/profile')}
        aria-busy={info.loading}>
        <span className="more-avatar" aria-hidden="true">
          {info.loading ? <span className="more-avatar-loading" /> : info.avatarUrl && info.avatarUrl !== failedAvatar ? (
            <img src={info.avatarUrl} alt="" width={52} height={52} onError={() => setFailedAvatar(info.avatarUrl)} />
          ) : initial}
        </span>
        <span className="more-row-copy">
          <span className="more-name" dir="auto">{info.loading ? 'Loading profile…' : name}</span>
          <span className="more-description">Profile &amp; settings</span>
        </span>
        <ChevronRight size={20} aria-hidden="true" />
      </Link>

      <div className="more-sections">
        <section aria-labelledby="more-tools">
          <h2 id="more-tools">Tools</h2>
          <div className="more-group">
            {tools.map(({ name, href, icon: Icon }) => (
              <Link key={href} tabIndex={0} to={tabDestination(href)} state={{ restoreTab: true }} className="more-row"
                onFocus={() => prefetchRoute(href)} onPointerEnter={() => prefetchRoute(href)} onTouchStart={() => prefetchRoute(href)}>
                <Icon size={24} aria-hidden="true" />
                <span className="more-row-copy">{name}</span>
                <ChevronRight size={20} aria-hidden="true" />
              </Link>
            ))}
            <button type="button" className="more-row" onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true })
              openAssistant()
            }}>
              <Bot size={24} aria-hidden="true" />
              <span className="more-row-copy">AI Assistant<span className="more-description">Talk through your finances</span></span>
              <ArrowUpRight size={20} aria-hidden="true" />
            </button>
          </div>
        </section>

        <section aria-labelledby="more-preferences">
          <h2 id="more-preferences">Preferences</h2>
          <div className="more-group">
            <button type="button" className="more-row" onClick={toggleTheme}>
              {theme === 'light' ? <Moon size={24} aria-hidden="true" /> : <Sun size={24} aria-hidden="true" />}
              <span className="more-row-copy">Appearance</span>
              <span className="more-value">{theme === 'light' ? 'Light' : 'Dark'}</span>
              <span className="sr-only">Switch to {theme === 'light' ? 'dark' : 'light'} mode</span>
            </button>
            {!standalone && (
              <details className="more-install">
                <summary className="more-row">
                  <Download size={24} aria-hidden="true" />
                  <span className="more-row-copy">Install on iPhone</span>
                  <ChevronRight size={20} aria-hidden="true" />
                </summary>
                <div className="more-install-copy">
                  <p>Open PennyWings in Safari. Open the page menu if needed, tap Share, then Add to Home Screen. Turn on Open as Web App if shown, then tap Add.</p>
                  <p>An internet connection is needed to load and save your finances.</p>
                </div>
              </details>
            )}
          </div>
          <button type="button" className="more-row sign-out-button" aria-haspopup="dialog" onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true })
            void signOut()
          }}>
            <LogOut size={24} aria-hidden="true" /><span>Sign out</span>
          </button>
        </section>
      </div>
    </div>
  )
}
