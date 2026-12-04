export const accountsKeys = {
  all: (userId: string) => ['accounts', userId] as const,
  archived: (userId: string) => ['accounts', userId, 'archived'] as const,
}
