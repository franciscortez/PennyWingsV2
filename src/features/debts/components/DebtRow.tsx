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
  bnpl: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
  credit_card: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
  other: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  personal_loan: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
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
        label: `Overdue by ${Math.abs(diffDays)} ${Math.abs(diffDays) === 1 ? 'day' : 'days'}`,
        style: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800',
      }
    }

    if (diffDays <= 3) {
      return {
        label: diffDays === 0 ? 'Due today' : `Due in ${diffDays} ${diffDays === 1 ? 'day' : 'days'}`,
        style: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
      }
    }

    return {
      label: `Due ${formatDate(debt.dueDate)}`,
      style: 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    }
  }, [debt.dueDate, debt.status])

  const totals = (
    <>
      <span className="block">Paid {currencyFormatter.format(paidAmount)}</span>
      <span className="block">Total {currencyFormatter.format(debt.originalAmount)}</span>
    </>
  )

  return (
    <tr aria-label={`Debt: ${debt.providerName}`} className="border-t border-slate-200/80 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40">
      <th scope="row" className="px-3 py-3 text-left font-normal sm:px-4">
        <span className="block text-sm font-semibold leading-snug text-slate-950 [overflow-wrap:anywhere] dark:text-white">
          {debt.providerName}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${debtTypeStyles[debt.debtType]}`}>
            {debtTypeLabels[debt.debtType]}
          </span>
          {debt.status !== 'outstanding' && (
            <span className={`text-xs ${textMuted}`}>{debt.status === 'paid' ? 'Paid in Full' : 'Archived'}</span>
          )}
        </span>
        {purchaseCount !== undefined && purchaseCount > 1 && (
          <span className={`mt-1 block text-xs ${textMuted}`}>{purchaseCount} purchases</span>
        )}
        {debt.note && <span className={`mt-1 block text-xs [overflow-wrap:anywhere] ${textMuted}`}>{debt.note}</span>}
        {!showFinancialColumns && dueStatus && <span className={`mt-1 inline-block rounded-md border px-1.5 py-0.5 text-xs ${dueStatus.style}`}>{dueStatus.label}</span>}
      </th>

      <td className="px-1.5 py-3 text-right sm:px-3">
        <span className={`block text-sm font-semibold text-slate-950 [overflow-wrap:anywhere] dark:text-white ${figure}`}>
          {currencyFormatter.format(debt.outstandingAmount)}
        </span>
        <span className={`mt-0.5 block text-xs ${textMuted}`}>{percentPaid}% paid</span>
        {!showFinancialColumns && <span className={`mt-1 block text-[11px] [overflow-wrap:anywhere] ${textMuted}`}>{totals}</span>}
      </td>

      {showFinancialColumns && (
        <>
          <td className={`px-3 py-3 text-right text-xs [overflow-wrap:anywhere] ${textMuted} ${figure}`}>{totals}</td>
          <td className="px-3 py-3">
            {dueStatus ? (
              <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs ${dueStatus.style}`}>
                <Clock size={12} className="shrink-0" aria-hidden="true" />
                {dueStatus.label}
              </span>
            ) : <span aria-label="No due date" className={textMuted}>—</span>}
          </td>
        </>
      )}

      <td className="py-2 pr-2 sm:pr-3">
        <div className="flex items-center justify-end gap-1">
          {!compact && (
            <>
              {debt.status !== 'archived' && onAddPurchase && (
                <AppButton variant="secondary" onClick={openRowAction(onAddPurchase)} className="min-w-11 px-2.5" title="Add purchase" aria-label={`Add purchase for ${debt.providerName}`}>
                  <Plus size={16} aria-hidden="true" />
                </AppButton>
              )}
              {debt.status === 'outstanding' && onPay && <AppButton variant="primary" onClick={openRowAction(onPay)} className="px-3">Pay</AppButton>}
              <AppButton variant="secondary" onClick={openRowAction(onHistory)} className="min-w-11 px-2.5" title="Activity history" aria-label={`History for ${debt.providerName}`}>
                <History size={16} aria-hidden="true" />
                <span className="hidden xl:inline">History</span>
              </AppButton>
            </>
          )}
          {menuItems.length > 0 && (
            <div className="relative" ref={menuWrapperRef}>
              <button
                ref={triggerRef}
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                onKeyDown={handleTriggerKeyDown}
                className="flex h-11 w-11 items-center justify-center rounded-full text-slate-600 hover:bg-slate-200 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
                aria-label={`Actions for ${debt.providerName}`}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-controls={menuOpen ? menuId : undefined}
              >
                <MoreVertical size={18} aria-hidden="true" />
              </button>
              {menuOpen && (
                <div
                  id={menuId}
                  ref={menuRef}
                  className="absolute right-0 top-full z-20 mt-1 w-40 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white py-1 shadow-lg data-[side=above]:top-auto data-[side=above]:bottom-full data-[side=above]:mt-0 data-[side=above]:mb-1 dark:border-slate-700 dark:bg-slate-900"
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
                      className={`flex min-h-11 w-full items-center gap-2 px-3 py-1.5 text-left text-sm font-medium hover:bg-pink-50 dark:hover:bg-slate-800 ${key === 'delete' ? 'text-red-700 dark:text-red-300' : 'text-slate-700 dark:text-slate-200'}`}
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
