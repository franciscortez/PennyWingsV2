import { useCallback } from 'react'
import { useMutation } from '@tanstack/react-query'

import { createBudget, deleteBudget, updateBudget } from '@/features/budgets/api/budgets.service'
import type { BudgetFormValues } from '@/features/budgets/model/budgets.types'
import { runMutation } from '@/shared/lib/run-mutation'

export function useBudgetMutations(
  userId: string | undefined,
  onSuccess: () => Promise<void>,
) {
  const addBudgetMutation = useMutation({
    mutationFn: async (values: BudgetFormValues) => {
      if (!userId) throw new Error('No user logged in.')
      await createBudget(userId, values)
    },
    onSuccess,
  })
  const editBudgetMutation = useMutation({
    mutationFn: async ({
      budgetId,
      values,
    }: {
      budgetId: string
      values: BudgetFormValues
    }) => {
      if (!userId) throw new Error('No user logged in.')
      await updateBudget(userId, budgetId, values)
    },
    onSuccess,
  })
  const deleteBudgetMutation = useMutation({
    mutationFn: async (budgetId: string) => {
      if (!userId) throw new Error('No user logged in.')
      await deleteBudget(userId, budgetId)
    },
    onSuccess,
  })
  const addBudget = useCallback(
    (values: BudgetFormValues) =>
      runMutation(
        () => addBudgetMutation.mutateAsync(values),
        'Unable to create budget.',
      ),
    [addBudgetMutation],
  )

  const editBudget = useCallback(
    (budgetId: string, values: BudgetFormValues) =>
      runMutation(
        () => editBudgetMutation.mutateAsync({ budgetId, values }),
        'Unable to update budget.',
      ),
    [editBudgetMutation],
  )

  const removeBudget = useCallback(
    (budgetId: string) =>
      runMutation(
        () => deleteBudgetMutation.mutateAsync(budgetId),
        'Unable to delete budget.',
      ),
    [deleteBudgetMutation],
  )

  return {
    addBudget,
    editBudget,
    removeBudget,
    deletingId: deleteBudgetMutation.isPending ? deleteBudgetMutation.variables ?? null : null,
    saving: addBudgetMutation.isPending || editBudgetMutation.isPending || deleteBudgetMutation.isPending,
  }
}
