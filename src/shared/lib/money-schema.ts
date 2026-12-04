import { z } from 'zod'

export const moneyValue = (fieldLabel: string) =>
  z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.coerce
      .number({ message: `Enter ${fieldLabel}.` })
      .positive(`${fieldLabel} must be greater than zero.`),
  )
