import { supabase } from '@/shared/api/supabase'
import { AppError } from '@/shared/lib/errors'
import type { SidebarProfile } from '@/features/profile/model/sidebar.types'

export const fetchSidebarProfile = async (
  userId: string,
): Promise<SidebarProfile | null> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, avatar_url')
    .retry(false)
    .eq('id', userId)
    .single<SidebarProfile>()

  if (error?.code === 'PGRST116') {
    return null
  }

  if (error) throw AppError.from(error)
  return data
}
