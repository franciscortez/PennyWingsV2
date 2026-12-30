import { useAuth } from '@/features/auth/hooks/useAuth'
import { alerts } from '@/shared/lib/alert'

export function useSignOutConfirmation() {
  const { signOut } = useAuth()

  return () => alerts.confirmLogout(async () => {
    const { error } = await signOut()
    return !error
  })
}
