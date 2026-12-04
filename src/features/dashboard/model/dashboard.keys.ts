export const dashboardKeys = {
  all: (userId: string) => ['dashboard', userId] as const,
  data: (userId: string, txLimit: number) =>
    [...dashboardKeys.all(userId), txLimit] as const,
}
