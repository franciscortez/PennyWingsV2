import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import {
  Archive,
  ArchiveRestore,
  Clock,
  CreditCard,
  Edit2,
  History,
  MoreVertical,
  Plus,
  Trash2,
  type LucideIcon,
} from 'lucide-react'

import { AppButton } from '@/shared/ui/Button'
import { figure, textMuted } from '@/shared/ui/surfaces'
import { useDismissable } from '@/shared/hooks/useDismissable'
import { daysUntil, formatDate } from '@/shared/lib/date'
import type { Debt, DebtType } from '@/features/debts/model/debts.types'

type DebtRowProps = {
  compact?: boolean
  showFinancialColumns?: boolean
  debt: Debt
  onAddPurchase?: (debt: Debt) => void
  onArchive?: (debt: Debt) => void
  onDelete?: (debt: Debt) => void
  onEdit?: (debt: Debt) => void
  onHistory: (debt: Debt) => void
  onPay?: (debt: Debt) => void
  onUnarchive?: (debt: Debt) => void
  purchaseCount?: number
}

const currencyFormatter = new Intl.NumberFormat('en-PH', {
  currency: 'PHP',
  minimumFractionDigits: 2,
  style: 'currency',
})

const debtTypeLabels: Record<DebtType, string> = {
  bnpl: 'Buy Now Pay Later',
  credit_card: 'Credit Card',
  other: 'Other Liability',
  personal_loan: 'Personal Loan',
}

type MenuItem = {
  Icon: LucideIcon
  key: string
  label: string
  onSelect: () => void
}

const debtTypeStyles: Record<DebtType, string> = {
  bnpl: 'bg-purple-500/10 text-purple-700 dark:bg-purple-400/15 dark:text-purple-300',
  credit_card: 'bg-blue-500/10 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300',
  other: 'bg-slate-500/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300',
  personal_loan: 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
}

export function DebtRow({
  compact = false,
  showFinancialColumns = false,
  debt,
  onAddPurchase,
  onArchive,
  onDelete,
  onEdit,
  onHistory,
  onPay,
  onUnarchive,
  purchaseCount,
}: DebtRowProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  const menuWrapperRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const menuItems: MenuItem[] = []

  if (debt.status !== 'archived' && onEdit) {
    menuItems.push({ key: 'edit', label: 'Edit', Icon: Edit2, onSelect: () => onEdit(debt) })
  }

  if (debt.status !== 'archived' && onArchive) {
    menuItems.push({ key: 'archive', label: 'Archive', Icon: Archive, onSelect: () => onArchive(debt) })
  }

  if (debt.status === 'archived' && onUnarchive) {
    menuItems.push({ key: 'restore', label: 'Restore', Icon: ArchiveRestore, onSelect: () => onUnarchive(debt) })
  }

  const canPay = debt.status === 'outstanding' && Boolean(onPay)
  const canAddPurchase = debt.status !== 'archived' && Boolean(onAddPurchase)

  if (compact) {
    if (canPay) menuItems.push({ key: 'pay', label: 'Pay', Icon: CreditCard, onSelect: () => onPay?.(debt) })
    if (canAddPurchase) menuItems.push({ key: 'purchase', label: 'Add purchase', Icon: Plus, onSelect: () => onAddPurchase?.(debt) })
    menuItems.push({ key: 'history', label: 'History', Icon: History, onSelect: () => onHistory(debt) })
  }

  if (debt.status === 'archived' && debt.outstandingAmount === 0 && onDelete) {
    menuItems.push({ key: 'delete', label: 'Delete debt', Icon: Trash2, onSelect: () => onDelete(debt) })
  }

  useDismissable({
    open: menuOpen,
    containerRef: menuWrapperRef,
    returnFocusRef: triggerRef,
    onDismiss: () => setMenuOpen(false),
  })

  useLayoutEffect(() => {
    const trigger = triggerRef.current
    const menu = menuRef.current
    if (!menuOpen || !trigger || !menu) return

    const viewport = window.visualViewport
    const placeMenu = () => {
      const anchor = trigger.getBoundingClientRect()
      const visibleTop = viewport?.offsetTop ?? 0
      let visibleBottom = visibleTop + (viewport?.height ?? window.innerHeight)
      if (compact) {
        for (const selector of ['.mobile-navigation-shell:not([hidden])', '.quick-add-fab:not([hidden])']) {
          const bounds = document.querySelector(selector)?.getBoundingClientRect()
          if (bounds?.height) visibleBottom = Math.min(visibleBottom, bounds.top)
        }
      }
      const below = visibleBottom - anchor.bottom - 8
      const above = anchor.top - visibleTop - 8
      const opensAbove = below < menu.scrollHeight && above > below
      menu.dataset.side = opensAbove ? 'above' : 'below'
      menu.style.maxHeight = `${Math.max(44, Math.floor(opensAbove ? above : below))}px`
    }

    placeMenu()
    menu.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true })
    window.addEventListener('resize', placeMenu)
    window.addEventListener('scroll', placeMenu, { capture: true, passive: true })
    viewport?.addEventListener('resize', placeMenu)
    viewport?.addEventListener('scroll', placeMenu)
    return () => {
      window.removeEventListener('resize', placeMenu)
      window.removeEventListener('scroll', placeMenu, true)
      viewport?.removeEventListener('resize', placeMenu)
      viewport?.removeEventListener('scroll', placeMenu)
    }
  }, [compact, menuOpen])

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' && !menuOpen) {
      event.preventDefault()
      setMenuOpen(true)
    }
  }

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    )
    const current = items.indexOf(document.activeElement as HTMLElement)
    let next: number | null = null

    if (event.key === 'ArrowDown') next = (current + 1) % items.length
    else if (event.key === 'ArrowUp') next = (current - 1 + items.length) % items.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = items.length - 1
    else if (event.key === 'Tab') setMenuOpen(false)

    if (next !== null) {
      event.preventDefault()
      items[next]?.focus()
    }
  }

  const openRowAction = (action: (debt: Debt) => void) => (event: MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.focus({ preventScroll: true })
    action(debt)
  }

  const paidAmount = debt.originalAmount - debt.outstandingAmount
  const percentPaid = Math.min(
    100,
    Math.max(0, Math.round((paidAmount / debt.originalAmount) * 100)),
  )

  const dueStatus = useMemo(() => {
    if (!debt.dueDate || debt.status !== 'outstanding') return null

    const diffDays = daysUntil(debt.dueDate)

    if (diffDays === null) return null

    if (diffDays < 0) {
      return {
        dot: 'bg-red-600 dark:bg-red-400',
        label: `Overdue by ${Math.abs(diffDays)} ${Math.abs(diffDays) === 1 ? 'day' : 'days'}`,
        style: 'bg-red-500/12 text-red-700 dark:bg-red-400/15 dark:text-red-300',
      }
    }

    if (diffDays <= 3) {
      return {
        dot: 'bg-amber-500 dark:bg-amber-400',
        label: diffDays === 0 ? 'Due today' : `Due in ${diffDays} ${diffDays === 1 ? 'day' : 'days'}`,
        style: 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200',
      }
    }

    return {
      dot: null,
      label: `Due ${formatDate(debt.dueDate)}`,
      style: 'bg-slate-500/10 text-slate-700 dark:bg-slate-400/12 dark:text-slate-300',
    }
  }, [debt.dueDate, debt.status])

  const totals = (
    <>
      <span className="block">Paid {currencyFormatter.format(paidAmount)}</span>
      <span className="block">Total {currencyFormatter.format(debt.originalAmount)}</span>
    </>
  )

  return (
    <tr
      aria-label={`Debt: ${debt.providerName}`}
      className="border-t border-slate-200/70 transition-colors duration-150 hover:bg-slate-900/[0.02] dark:border-slate-800/80 dark:hover:bg-white/[0.025]"
    >
      <th scope="row" className="px-4 py-4 text-left font-normal sm:px-5">
        <span className="block text-[15px] font-semibold leading-snug tracking-[-0.01em] text-slate-950 [overflow-wrap:anywhere] dark:text-white">
          {debt.providerName}
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${debtTypeStyles[debt.debtType]}`}>
            {debtTypeLabels[debt.debtType]}
          </span>
          {debt.status !== 'outstanding' && (
            <span className={`text-xs font-medium ${debt.status === 'paid' ? 'text-emerald-700 dark:text-emerald-300' : textMuted}`}>
              {debt.status === 'paid' ? 'Paid in Full' : 'Archived'}
            </span>
          )}
        </span>
        {purchaseCount !== undefined && purchaseCount > 1 && (
          <span className={`mt-1 block text-xs ${textMuted}`}>{purchaseCount} purchases</span>
        )}
        {debt.note && <span className={`mt-1 block text-xs [overflow-wrap:anywhere] ${textMuted}`}>{debt.note}</span>}
        {!showFinancialColumns && dueStatus && (
          <span className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${dueStatus.style}`}>
            {dueStatus.dot ? <span className={`h-1.5 w-1.5 rounded-full ${dueStatus.dot}`} aria-hidden="true" /> : null}
            {dueStatus.label}
          </span>
        )}
      </th>

      <td className="px-2 py-4 text-right sm:px-3">
        <span className={`block text-[15px] font-semibold tracking-[-0.01em] text-slate-950 [overflow-wrap:anywhere] dark:text-white ${figure}`}>
          {currencyFormatter.format(debt.outstandingAmount)}
        </span>
        <span className={`mt-0.5 block text-xs ${textMuted}`}>{percentPaid}% paid</span>
        <div
          className="ml-auto mt-1.5 h-1 w-20 max-w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
          aria-hidden="true"
        >
          <div
            className={`h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none ${
              percentPaid >= 100
                ? 'bg-emerald-500 dark:bg-emerald-400'
                : 'bg-pink-600 dark:bg-pink-400'
            }`}
            style={{ width: `${percentPaid}%` }}
          />
        </div>
        {!showFinancialColumns && <span className={`mt-1.5 block text-[11px] [overflow-wrap:anywhere] ${textMuted}`}>{totals}</span>}
      </td>

      {showFinancialColumns && (
        <>
          <td className={`px-3 py-4 text-right text-xs leading-relaxed [overflow-wrap:anywhere] ${textMuted} ${figure}`}>{totals}</td>
          <td className="px-3 py-4">
            {dueStatus ? (
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${dueStatus.style}`}>
                {dueStatus.dot ? (
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dueStatus.dot}`} aria-hidden="true" />
                ) : (
                  <Clock size={12} className="shrink-0 opacity-75" aria-hidden="true" />
                )}
                <span>{dueStatus.label}</span>
              </span>
            ) : (
              <span aria-label="No due date" className={textMuted}>—</span>
            )}
          </td>
        </>
      )}

      <td className="py-3 pr-3 sm:pr-4">
        <div className="flex items-center justify-end gap-1.5">
          {!compact && (
            <>
              {debt.status !== 'archived' && onAddPurchase && (
                <button
                  type="button"
                  onClick={openRowAction(onAddPurchase)}
                  className="inline-flex h-10 min-w-10 items-center justify-center rounded-full bg-slate-900/[0.045] px-2.5 text-slate-700 transition-[background-color,transform] duration-150 hover:bg-slate-900/[0.09] active:scale-[0.97] motion-reduce:transform-none dark:bg-white/[0.07] dark:text-slate-200 dark:hover:bg-white/[0.13]"
                  title="Add purchase"
                  aria-label={`Add purchase for ${debt.providerName}`}
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              )}
              {debt.status === 'outstanding' && onPay && (
                <AppButton variant="primary" size="sm" onClick={openRowAction(onPay)} className="px-4">
                  Pay
                </AppButton>
              )}
              <button
                type="button"
                onClick={openRowAction(onHistory)}
                className="inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full bg-slate-900/[0.045] px-3 text-xs font-semibold text-slate-700 transition-[background-color,transform] duration-150 hover:bg-slate-900/[0.09] active:scale-[0.97] motion-reduce:transform-none dark:bg-white/[0.07] dark:text-slate-200 dark:hover:bg-white/[0.13]"
                title="Activity history"
                aria-label={`History for ${debt.providerName}`}
              >
                <History size={15} aria-hidden="true" />
                <span className="hidden xl:inline">History</span>
              </button>
            </>
          )}
          {menuItems.length > 0 && (
            <div className="relative" ref={menuWrapperRef}>
              <button
                ref={triggerRef}
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                onKeyDown={handleTriggerKeyDown}
                className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition-[background-color,color,transform] duration-150 hover:bg-slate-900/[0.06] hover:text-slate-900 active:scale-[0.96] motion-reduce:transform-none dark:text-slate-400 dark:hover:bg-white/[0.09] dark:hover:text-white"
                aria-label={`Actions for ${debt.providerName}`}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-controls={menuOpen ? menuId : undefined}
              >
                <MoreVertical size={17} aria-hidden="true" />
              </button>
              {menuOpen && (
                <div
                  id={menuId}
                  ref={menuRef}
                  className="absolute right-0 top-full z-20 mt-1.5 w-44 overflow-y-auto overscroll-contain rounded-2xl border border-slate-200/70 bg-white/90 p-1.5 shadow-[0_14px_36px_-10px_rgb(15_23_42/0.24)] backdrop-blur-xl data-[side=above]:top-auto data-[side=above]:bottom-full data-[side=above]:mt-0 data-[side=above]:mb-1.5 dark:border-slate-700/70 dark:bg-slate-900/92"
                  role="menu"
                  aria-label="Debt actions"
                  onKeyDown={handleMenuKeyDown}
                >
                  {menuItems.map(({ key, label, Icon, onSelect }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        triggerRef.current?.focus()
                        setMenuOpen(false)
                        onSelect()
                      }}
                      className={`flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-sm font-medium transition-colors ${
                        key === 'delete'
                          ? 'text-red-700 hover:bg-red-500/10 dark:text-red-300 dark:hover:bg-red-400/15'
                          : 'text-slate-700 hover:bg-slate-900/[0.05] dark:text-slate-200 dark:hover:bg-white/[0.08]'
                      }`}
                      role="menuitem"
                      tabIndex={-1}
                    >
                      <Icon size={15} aria-hidden="true" />
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </td>
    </tr>
  )
}
