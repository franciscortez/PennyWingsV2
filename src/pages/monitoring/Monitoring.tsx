import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'

import { BudgetModal } from '@/features/budgets'
import { BudgetsPanel } from '@/features/budgets'
import { GoalModal } from '@/features/goals'
import { GoalsPanel } from '@/features/goals'
import { useAuth } from '@/features/auth'
import { OfflineDataState } from '@/shared/ui/OfflineDataState'
import { useUnavailableOfflineData } from '@/shared/hooks/useUnavailableOfflineData'
import { useErrorAlert } from '@/shared/hooks/useErrorAlert'
import { useMonitoringData } from '@/workflows/monitoring/useMonitoringData'
import type { ModalMode } from '@/shared/ui/MonitoringControls'
import { alerts } from '@/shared/lib/alert'
import {
  MonitoringHeader,
  MonitoringSkeleton,
  MonitoringSummarySection,
  MonitoringTabs,
} from '@/pages/monitoring'
import type { Budget, BudgetFormValues } from '@/features/budgets/model'
import type { Goal, GoalFormValues } from '@/features/goals/model'
import type { MonitoringTab } from '@/workflows/financial-cache/monitoring.keys'

const getTabFromUrl = (value: string | null): MonitoringTab =>
  value === 'goals' ? 'goals' : 'budgets'

export default function Monitoring() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = getTabFromUrl(searchParams.get('tab'))
  const [budgetModal, setBudgetModal] = useState<{
    budget: Budget | null
    mode: ModalMode
  } | null>(null)
  const [goalModal, setGoalModal] = useState<{
    goal: Goal | null
    mode: ModalMode
  } | null>(null)
  const {
    accounts,
    addBudget,
    addGoal,
    budgets,
    deletingId,
    editBudget,
    editGoal,
    error,
    expenseCategories,
    goals,
    loading,
    hasLoadedData,
    optionsLoading,
    removeBudget,
    removeGoal,
    saving,
    summary,
  } = useMonitoringData(user?.id, activeTab)
  useErrorAlert(error)
  const unavailable = useUnavailableOfflineData(hasLoadedData)

  const linkedGoalCount = useMemo(
    () => goals.filter((goal) => goal.linkedAccount).length,
    [goals],
  )

  const openCreateBudgetModal = useCallback(() => {
    setBudgetModal({ mode: 'create', budget: null })
  }, [])

  const openCreateGoalModal = useCallback(() => {
    setGoalModal({ mode: 'create', goal: null })
  }, [])

  if (unavailable) return <OfflineDataState />
  if (loading) {
    return (
      <>
        <MonitoringSkeleton />
      </>
    )
  }

  const closeBudgetModal = () => {
    if (!saving) {
      setBudgetModal(null)
    }
  }

  const closeGoalModal = () => {
    if (!saving) {
      setGoalModal(null)
    }
  }

  const handleTabChange = (tab: MonitoringTab) => {
    setSearchParams({ tab })
  }

  const handleSaveBudget = async (values: BudgetFormValues) => {
    if (!budgetModal) {
      return false
    }

    const { error: saveError } =
      budgetModal.mode === 'edit' && budgetModal.budget
        ? await editBudget(budgetModal.budget.id, values)
        : await addBudget(values)

    if (saveError) {
      alerts.error(saveError.message)
      return false
    }

    alerts.success(
      budgetModal.mode === 'edit' ? 'Budget updated.' : 'Budget created.',
    )
    setBudgetModal(null)
    return true
  }

  const handleSaveGoal = async (values: GoalFormValues) => {
    if (!goalModal) {
      return false
    }

    const { error: saveError } =
      goalModal.mode === 'edit' && goalModal.goal
        ? await editGoal(goalModal.goal.id, values)
        : await addGoal(values)

    if (saveError) {
      alerts.error(saveError.message)
      return false
    }

    alerts.success(goalModal.mode === 'edit' ? 'Goal updated.' : 'Goal created.')
    setGoalModal(null)
    return true
  }

  const handleDeleteBudget = async (budget: Budget) => {
    const confirmed = await alerts.confirmDelete(
      'Budget',
      `Delete the ${budget.category?.name ?? 'selected'} budget?`,
    )

    if (!confirmed) {
      return
    }

    const { error: deleteError } = await removeBudget(budget.id)

    if (deleteError) {
      alerts.error(deleteError.message)
    } else {
      alerts.success('Budget deleted.')
    }
  }

  const handleDeleteGoal = async (goal: Goal) => {
    const confirmed = await alerts.confirmDelete(
      'Goal',
      `Delete "${goal.name}"?`,
    )

    if (!confirmed) {
      return
    }

    const { error: deleteError } = await removeGoal(goal.id)

    if (deleteError) {
      alerts.error(deleteError.message)
    } else {
      alerts.success('Goal deleted.')
    }
  }

  return (
    <>
      <div className="app-design min-w-0 space-y-8 pb-20">
        <MonitoringHeader
          activeTab={activeTab}
          onCreateBudget={openCreateBudgetModal}
          onCreateGoal={openCreateGoalModal}
        />

        <MonitoringSummarySection
          budgetCount={budgets.length}
          goalCount={goals.length}
          linkedGoalCount={linkedGoalCount}
          loading={loading}
          summary={summary}
        />

        <MonitoringTabs
          activeTab={activeTab}
          budgetCount={budgets.length}
          goalCount={goals.length}
          onChange={handleTabChange}
        />

        {activeTab === 'budgets' ? (
          <BudgetsPanel
            budgets={budgets}
            deletingId={deletingId}
            loading={loading}
            onCreate={openCreateBudgetModal}
            onDelete={handleDeleteBudget}
            onEdit={(budget) => setBudgetModal({ mode: 'edit', budget })}
          />
        ) : (
          <GoalsPanel
            deletingId={deletingId}
            goals={goals}
            loading={loading}
            onCreate={openCreateGoalModal}
            onDelete={handleDeleteGoal}
            onEdit={(goal) => setGoalModal({ mode: 'edit', goal })}
          />
        )}
      </div>

      {budgetModal ? (
        <BudgetModal
          budget={budgetModal.budget}
          categories={expenseCategories}
          mode={budgetModal.mode}
          saving={saving || optionsLoading}
          onClose={closeBudgetModal}
          onSubmit={handleSaveBudget}
        />
      ) : null}

      {goalModal ? (
        <GoalModal
          accounts={accounts}
          goal={goalModal.goal}
          mode={goalModal.mode}
          saving={saving || optionsLoading}
          onClose={closeGoalModal}
          onSubmit={handleSaveGoal}
        />
      ) : null}
    </>
  )
}
