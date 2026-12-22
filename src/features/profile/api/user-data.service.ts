import { supabase } from '@/shared/api/supabase'
import { AppError } from '@/shared/lib/errors'

export const deleteAllUserData = async (): Promise<void> => {
  const { error } = await supabase.rpc('delete_user_data_checked' as never)

  if (error) {
    throw AppError.from(error, 'Unable to delete your data. Please try again.')
  }
}
