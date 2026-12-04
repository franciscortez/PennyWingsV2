export const debtsKeys = {
  all: (userId: string) => ['debts', userId] as const,
  history: (userId: string) => ['debtHistory', userId] as const,
  charges: (userId: string, debtId?: string) =>
    ['debtCharges', userId, debtId ?? 'all'] as const,
  payments: (userId: string, debtId?: string) =>
    ['debtPayments', userId, debtId ?? 'all'] as const,
  chargeQueries: (userId: string) => ['debtCharges', userId] as const,
  paymentQueries: (userId: string) => ['debtPayments', userId] as const,
}
