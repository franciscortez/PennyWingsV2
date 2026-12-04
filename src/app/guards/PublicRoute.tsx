import { readReturnTarget } from '@/shared/config/navigation-state'
import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { Navigate } from 'react-router'

import { PageLoader } from '@/shared/ui'
import { useAuth } from '@/features/auth'
import { syncThemeColor } from '@/shared/lib/theme'

type PublicRouteProps = {
  children: ReactNode
}

export default function PublicRoute({ children }: PublicRouteProps) {
  const { loading, user } = useAuth()

  useEffect(() => {
    document.documentElement.classList.remove('dark')
    document.documentElement.style.colorScheme = 'light'
    syncThemeColor('light')
  }, [])

  if (loading) {
    return <PageLoader forceLight />
  }

  if (user) {
    return <Navigate to={readReturnTarget()} replace />
  }

  return children
}
