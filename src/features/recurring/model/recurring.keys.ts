export const recurringKeys = {
  all: (userId: string) => ['recurring', userId] as const,
  candidates: (userId: string, occurrenceId: string) => ['recurring-candidates', userId, occurrenceId] as const,
  candidateQueries: (userId: string) => ['recurring-candidates', userId] as const,
}
