export const reportsKeys = {
  all: (userId: string) => ['reports', userId] as const,
  dailySpending: (userId: string, month: string) =>
    [...reportsKeys.all(userId), 'daily', month] as const,
}
