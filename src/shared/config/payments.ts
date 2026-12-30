export type PaymentView = 'all' | 'debts' | 'recurring'

export function paymentPath(view: PaymentView, params?: Record<string, string>) {
  const search = new URLSearchParams(params)
  if (view !== 'all') search.set('view', view)
  return search.size ? `/payments?${search}` : '/payments'
}
