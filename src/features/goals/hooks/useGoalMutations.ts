import { useCallback } from 'react'
import { useMutation } from '@tanstack/react-query'

import { createGoal, deleteGoal, updateGoal } from '@/features/goals/api/goals.service'
import type { GoalFormValues } from '@/features/goals/model/goals.types'
import { runMutation } from '@/shared/lib/run-mutation'

export function useGoalMutations(
  userId: string | undefined,
  onSuccess: () => Promise<void>,
) {
  const addGoalMutation = useMutation({
    mutationFn: async (values: GoalFormValues) => {
      if (!userId) throw new Error('No user logged in.')
      await createGoal(userId, values)
    },
    onSuccess,
  })
  const editGoalMutation = useMutation({
    mutationFn: async ({
      goalId,
      values,
    }: {
      goalId: string
      values: GoalFormValues
    }) => {
      if (!userId) throw new Error('No user logged in.')
      await updateGoal(userId, goalId, values)
    },
    onSuccess,
  })
  const deleteGoalMutation = useMutation({
    mutationFn: async (goalId: string) => {
      if (!userId) throw new Error('No user logged in.')
      await deleteGoal(userId, goalId)
    },
    onSuccess,
  })

  const addGoal = useCallback(
    (values: GoalFormValues) =>
      runMutation(
        () => addGoalMutation.mutateAsync(values),
        'Unable to create goal.',
      ),
    [addGoalMutation],
  )

  const editGoal = useCallback(
    (goalId: string, values: GoalFormValues) =>
      runMutation(
        () => editGoalMutation.mutateAsync({ goalId, values }),
        'Unable to update goal.',
      ),
    [editGoalMutation],
  )

  const removeGoal = useCallback(
    (goalId: string) =>
      runMutation(
        () => deleteGoalMutation.mutateAsync(goalId),
        'Unable to delete goal.',
      ),
    [deleteGoalMutation],
  )

  return {
    addGoal,
    editGoal,
    removeGoal,
    deletingId: deleteGoalMutation.isPending ? deleteGoalMutation.variables ?? null : null,
    saving: addGoalMutation.isPending || editGoalMutation.isPending || deleteGoalMutation.isPending,
  }
}
