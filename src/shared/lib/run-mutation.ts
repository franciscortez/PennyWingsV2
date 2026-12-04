import { AppError } from '@/shared/lib/errors'

export const runMutation = async (
  operation: () => Promise<unknown>,
  fallback: string,
) => {
  try {
    await operation()
    return { error: null }
  } catch (error) {
    return { error: AppError.from(error, fallback) }
  }
}
