import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'

import '@/styles/finance.css'
import './monitoring.css'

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
    optionsUnavailable,
    removeBudget,
    removeGoal,
    saving,
    summary,
  } = useMonitoringData(user?.id, activeTab)
  useErrorAlert(error)
  const unavailable = useUnavailableOfflineData(hasLoadedData)

  const activeButton = useRef<HTMLButtonElement>(null)
  const restoreTabFocus = useRef(false)

  useLayoutEffect(() => {
    if (loading || !restoreTabFocus.current) return
    restoreTabFocus.current = false
    if (document.activeElement === document.body) activeButton.current?.focus()
  }, [activeTab, loading])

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

  if (unavailable) return <div className="wrap-anywhere"><OfflineDataState /></div>
  if (loading) return <MonitoringSkeleton />
  if (error && !hasLoadedData) {
    return (
      <div className="app-design monitoring-design">
        <h1>Budgets &amp; Goals</h1>
        <section className="plans-unavailable" role="alert">
          <h2>Your plans are unavailable</h2>
          <p>Check your connection and reload to try again.</p>
          <button type="button" onClick={() => window.location.reload()}>Reload plans</button>
        </section>
      </div>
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
    if (tab === activeTab) return
    restoreTabFocus.current = document.activeElement?.matches(':focus-visible') ?? false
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
      <div
        className="app-design monitoring-design"
        onFocus={event => {
          if (event.target.matches(':focus-visible')) {
            event.target.scrollIntoView?.({ block: 'nearest', behavior: 'instant' })
          }
        }}
      >
        <MonitoringHeader
          activeTab={activeTab}
          onCreateBudget={openCreateBudgetModal}
          onCreateGoal={openCreateGoalModal}
        />

        <div className="plans-layout">
          <MonitoringSummarySection
            budgetCount={budgets.length}
            goalCount={goals.length}
            linkedGoalCount={linkedGoalCount}
            summary={summary}
          />

          <div className="plans-content">
            <MonitoringTabs
              activeButton={activeButton}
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
        </div>
      </div>

      {budgetModal ? (
        <BudgetModal
          budget={budgetModal.budget}
          categories={expenseCategories}
          mode={budgetModal.mode}
          saving={saving}
          onClose={closeBudgetModal}
          onSubmit={handleSaveBudget}
        />
      ) : null}

      {goalModal ? (
        <GoalModal
          accounts={accounts}
          goal={goalModal.goal}
          mode={goalModal.mode}
          saving={saving}
          optionsLoading={optionsLoading}
          optionsUnavailable={optionsUnavailable}
          onClose={closeGoalModal}
          onSubmit={handleSaveGoal}
        />
      ) : null}
    </>
  )
}
