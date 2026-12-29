import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import { DebtFormSheet } from './DebtFormSheet'
import { debtUpdateSchema } from '@/features/debts/model/debts.schema'
import type { Debt, DebtUpdateValues } from '@/features/debts/model/debts.types'

type EditDebtModalProps = {
  debt: Debt
  onClose: () => void
  onSubmit: (id: string, values: DebtUpdateValues) => Promise<boolean>
  saving: boolean
}

export function EditDebtModal({
  debt,
  onClose,
  onSubmit,
  saving,
}: EditDebtModalProps) {
  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<DebtUpdateValues>({
    defaultValues: {
      debt_type: debt.debtType,
      due_date: debt.dueDate ?? '',
      note: debt.note ?? '',
      provider_name: debt.providerName,
    },
    resolver: zodResolver(debtUpdateSchema),
  })

  const handleFormSubmit = async (values: DebtUpdateValues) => {
    const success = await onSubmit(debt.id, {
      debt_type: values.debt_type,
      due_date: values.due_date || null,
      note: values.note || null,
      provider_name: values.provider_name.trim(),
    })
    if (success) {
      onClose()
    }
  }

  return (
    <DebtFormSheet
      errors={errors}
      register={register}
      onClose={onClose}
      onSubmit={handleSubmit(handleFormSubmit)}
      saving={saving}
      editingProvider={debt.providerName}
    />
  )
}
