import type { ComponentType } from 'react'

type PageModule = { default: ComponentType }

/**
 * One dynamic import per page. `App` builds its `lazy()` routes from this map
 * and the navigation links call `prefetchRoute`, so a hover or focus starts
 * loading the same chunk the click will need. Vite dedupes the import.
 */
export const pageImporters = {
  accounts: () => import('@/pages/accounts/Accounts'),
  dashboard: () => import('@/pages/dashboard/Dashboard'),
  debts: () => import('@/pages/debts/Debts'),
  forgotPassword: () => import('@/pages/auth/ForgotPassword'),
  home: () => import('@/pages/home/Home'),
  login: () => import('@/pages/auth/Login'),
  monitoring: () => import('@/pages/monitoring/Monitoring'),
  notifications: () => import('@/pages/notifications/Notifications'),
  notFound: () => import('@/pages/not-found/NotFound'),
  profile: () => import('@/pages/profile/Profile'),
  recurring: () => import('@/pages/recurring/Recurring'),
  register: () => import('@/pages/auth/Register'),
  reports: () => import('@/pages/reports/Reports'),
  resetPassword: () => import('@/pages/auth/ResetPassword'),
  terms: () => import('@/pages/terms/TermsAndConditions'),
  transactions: () => import('@/pages/transactions/Transactions'),
} satisfies Record<string, () => Promise<PageModule>>

const routeToPage: Record<string, keyof typeof pageImporters> = {
  '/accounts': 'accounts',
  '/dashboard': 'dashboard',
  '/debts': 'debts',
  '/monitoring': 'monitoring',
  '/notifications': 'notifications',
  '/profile': 'profile',
  '/recurring': 'recurring',
  '/reports': 'reports',
  '/transactions': 'transactions',
}

/** Starts loading the page chunk for an app route. Safe to call repeatedly. */
export function prefetchRoute(path: string): void {
  const page = routeToPage[path]

  if (page) {
    void pageImporters[page]()
  }
}
