import { readReturnTarget } from '@/shared/config/navigation-state'
import type { ReactNode } from 'react'
import { Navigate } from 'react-router'

import { PageLoader } from '@/shared/ui'
import { useAuth } from '@/features/auth'

type PublicRouteProps = {
  children: ReactNode
}

export default function PublicRoute({ children }: PublicRouteProps) {
  const { loading, user } = useAuth()

  if (loading) {
    return <PageLoader />
  }

  if (user) {
    return <Navigate to={readReturnTarget()} replace />
  }

  return children
}
