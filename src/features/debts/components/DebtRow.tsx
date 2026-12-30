import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import {
  Archive,
  ArchiveRestore,
  Edit2,
  History,
  MoreVertical,
  ShoppingBag,
  Trash2,
  type LucideIcon,
} from 'lucide-react'

import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { reportCurrency } from '@/shared/lib/currency'
import { useDismissable } from '@/shared/hooks/useDismissable'
import { useFinancialDate } from '@/shared/hooks/useFinancialDate'
import { formatDate } from '@/shared/lib/date'
import { debtTypeLabels } from '@/features/debts/lib/debtTypeLabels'
import { getDebtUrgency } from '@/features/debts/model/debtUrgency'
import type { Debt } from '@/features/debts/model/debts.types'

type DebtRowProps = {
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

function formatDebtAmount(amount: number) {
  const value = reportCurrency.format(amount)
  return value.includes(',') ? <FormattedFigure value={value} /> : value
}

type MenuItem = {
  Icon: LucideIcon
  key: string
  label: string
  onSelect: () => void
}

export function DebtRow({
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
      const viewportTop = viewport?.offsetTop ?? 0
      const header = document.querySelector('.mobile-app-header')?.getBoundingClientRect()
      const visibleTop = Math.max(viewportTop, header?.bottom ?? 0)
      let visibleBottom = viewportTop + (viewport?.height ?? window.innerHeight)
      const panel = menu.getBoundingClientRect()
      for (const selector of ['.mobile-navigation-shell:not([hidden])', '.quick-add-fab:not([hidden])']) {
        const bounds = document.querySelector(selector)?.getBoundingClientRect()
        if (bounds?.height && bounds.left < panel.right && bounds.right > panel.left) {
          visibleBottom = Math.min(visibleBottom, bounds.top)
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
  }, [menuOpen])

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
    Math.max(0, debt.originalAmount > 0 ? Math.round((paidAmount / debt.originalAmount) * 100) : 0),
  )

  const today = useFinancialDate()
  const urgency = getDebtUrgency(debt, today)

  return (
    <tr role="row" aria-label={`Debt: ${debt.providerName}`}>
      <th role="rowheader" scope="row" className="debt-provider">
        <strong>{debt.providerName}</strong>
        <span>{debtTypeLabels[debt.debtType]}</span>
        {debt.status !== 'outstanding' && <span>{debt.status === 'paid' ? 'Paid in Full' : 'Archived'}</span>}
        {purchaseCount !== undefined && purchaseCount > 1 && <span>{purchaseCount} purchases</span>}
        {debt.note && (debt.note.length > 100 ? (
          <details>
            <summary>View note</summary>
            <span>{debt.note}</span>
          </details>
        ) : <span>{debt.note}</span>)}
      </th>
      <td role="cell" className="debt-remaining">
        <strong>{formatDebtAmount(debt.outstandingAmount)}</strong>
        <span>{percentPaid}% paid</span>
        <div className="debt-track" aria-hidden="true">
          <div style={{ width: percentPaid + '%' }} />
        </div>
      </td>
      <td role="cell" className="debt-totals">
        <span>Paid {formatDebtAmount(paidAmount)}</span>
        <span>Total {formatDebtAmount(debt.originalAmount)}</span>
      </td>
      <td role="cell" className="debt-due">
        {urgency?.status === 'overdue' && (
          <span className="debt-overdue">Overdue by {Math.abs(urgency.days)} {urgency.days === -1 ? 'day' : 'days'}</span>
        )}
        {urgency?.status === 'today' && <span className="debt-soon">Due today</span>}
        {urgency?.status === 'upcoming' && (
          <span className="debt-soon">Due in {urgency.days} {urgency.days === 1 ? 'day' : 'days'}</span>
        )}
        {urgency?.status === 'future' && <span>Due {formatDate(debt.dueDate)}</span>}
        {!debt.dueDate && debt.status === 'outstanding' && <span>No due date</span>}
      </td>
      <td role="cell" className="debt-action-cell">
        <div className="debt-actions">
          {debt.status === 'outstanding' && onPay && (
            <button type="button" className="debt-primary" onClick={openRowAction(onPay)}>Pay</button>
          )}
          {debt.status !== 'archived' && onAddPurchase && (
            <button
              type="button"
              onClick={openRowAction(onAddPurchase)}
              title="Add purchase"
              aria-label={`Add purchase for ${debt.providerName}`}
            >
              <ShoppingBag size={18} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={openRowAction(onHistory)}
            title="Activity history"
            aria-label={`History for ${debt.providerName}`}
          >
            <History size={18} aria-hidden="true" />
          </button>
          {menuItems.length > 0 && (
            <div className="relative" ref={menuWrapperRef}>
              <button
                ref={triggerRef}
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                onKeyDown={handleTriggerKeyDown}
                className="debt-more"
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
                  className="debt-menu"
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
                      className={key === 'delete' ? 'debt-overdue' : undefined}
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
