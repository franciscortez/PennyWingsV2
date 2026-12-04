export type MonitoringTab = 'budgets' | 'goals'

export const monitoringKeys = {
  all: (userId: string) => ['monitoring', userId] as const,
  data: (userId: string, tab: MonitoringTab) =>
    [...monitoringKeys.all(userId), tab] as const,
}
