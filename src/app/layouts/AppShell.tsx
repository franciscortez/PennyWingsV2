import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router'

import Layout from '@/app/layouts/Layout'
import ProtectedRoute from '@/app/guards/ProtectedRoute'
import RouteTransition from '@/app/router/RouteTransition'
import { ConnectionFeedbackProvider } from '@/shared/ui/ConnectionFeedbackProvider'
import { useAuth } from '@/features/auth'
import { OfflineRouteBoundary } from '@/app/router/OfflineRouteBoundary'

/**
 * The signed-in app chrome, mounted once for every protected route. The guard,
 * theme provider, sidebar, dock and assistant widget persist across navigation;
 * only the routed page inside `Outlet` changes. Suspense sits inside so a page
 * chunk that is still loading never takes the chrome down with it.
 */
export default function AppShell() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  return (
    <ProtectedRoute>
      <ConnectionFeedbackProvider key={user?.id ?? 'anonymous'}>
        <Layout>
          <RouteTransition>
            <OfflineRouteBoundary key={pathname}>
              <Suspense fallback={<div aria-busy="true" className="min-h-[60dvh]" />}>
                <Outlet />
              </Suspense>
            </OfflineRouteBoundary>
          </RouteTransition>
        </Layout>
      </ConnectionFeedbackProvider>
    </ProtectedRoute>
  )
}
