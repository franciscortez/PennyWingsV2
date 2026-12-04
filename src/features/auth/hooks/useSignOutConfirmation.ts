import { useAuth } from '@/features/auth/hooks/useAuth'
import { alerts } from '@/shared/lib/alert'

export function useSignOutConfirmation() {
  const { signOut } = useAuth()

  return async () => {
    const confirmed = await alerts.confirmLogout()
    if (confirmed) void signOut()
  }
}
