import { useSyncExternalStore } from 'react'
import { BarChart3, CreditCard, History, Home, MoreHorizontal } from 'lucide-react'
import { Link, useLocation } from 'react-router'

import { useMobileKeyboard } from '@/shared/hooks/useMobileKeyboard'
import { prefetchRoute } from '@/app/router/routePrefetch'
import { tabDestination, subscribeNavigation, navigationSnapshot } from '@/shared/config/navigation-state'

import './mobile-navigation.css'

const destinations = [
  { label: 'Home', name: 'Dashboard', href: '/dashboard', icon: Home },
  { label: 'Accounts', name: 'Accounts', href: '/accounts', icon: CreditCard },
  { label: 'Activity', name: 'Activity', href: '/transactions', icon: History },
  { label: 'Reports', name: 'Reports', href: '/reports', icon: BarChart3 },
  { label: 'More', name: 'More', href: '/more', icon: MoreHorizontal },
]

export function MobileNavigation() {
  const { pathname } = useLocation()
  useSyncExternalStore(subscribeNavigation, navigationSnapshot)
  const keyboardOpen = useMobileKeyboard()
  const path = pathname.replace(/\/+$/, '')
  const section = ['/profile', '/payments', '/debts', '/recurring', '/notifications', '/monitoring'].includes(path) ? '/more' : path
  const activeIndex = destinations.findIndex(({ href }) => href === section)

  return (
    <div className="mobile-navigation-shell" hidden={keyboardOpen}>
      <nav aria-label="Primary mobile navigation" className="mobile-dock">
        {activeIndex >= 0 && (
          <span
            aria-hidden="true"
            className="mobile-dock-indicator"
            style={{ transform: `translateX(${activeIndex * 100}%)` }}
          />
        )}
        {destinations.map(({ href, icon: Icon, label, name }) => {
          const active = path === href
          const selected = section === href

          return (
            <Link
              key={href}
              tabIndex={0}
              to={tabDestination(href)}
              state={{ restoreTab: true }}
              onClick={(event) => {
                if (active && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                  event.preventDefault()
                  window.scrollTo({ top: 0, behavior: 'instant' })
                }
              }}
              onFocus={() => prefetchRoute(href)}
              onPointerEnter={() => prefetchRoute(href)}
              onTouchStart={() => prefetchRoute(href)}
              aria-label={name === label ? name : `${label} (${name})`}
              aria-current={active ? 'page' : selected ? 'location' : undefined}
              className="mobile-dock-item"
              data-selected={selected}
            >
              <span className="mobile-dock-icon" aria-hidden="true">
                <Icon size={24} strokeWidth={selected ? 2.25 : 1.75} />
              </span>
              <span className="mobile-dock-label">{label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
