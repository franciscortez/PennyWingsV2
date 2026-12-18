import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AccountSnapshotSection } from '@/features/reports/components/AccountSnapshotSection'
import type { MonthlyReport, ReportAccountSnapshot } from '@/features/reports/model/reports.types'

function buildReport(accountSnapshot: ReportAccountSnapshot[]): MonthlyReport {
  return {
    accountSnapshot,
    categoryBreakdown: [],
    expenseTotal: 0,
    generatedAt: '2026-02-01T00:00:00Z',
    id: 'report-1',
    incomeTotal: 0,
    netCashflow: 0,
    reportMonth: '2026-01-01',
    transactionCount: 0,
    transferTotal: 0,
    withdrawalTotal: 0,
  }
}

describe('AccountSnapshotSection', () => {
  it('renders official provider logos for renamed cards, wallet types, and Wise', () => {
    render(
      <AccountSnapshotSection
        report={buildReport([
          {
            accountType: 'debit',
            balance: 15000,
            color: '#08337A',
            id: 'card-1',
            isActive: true,
            kind: 'card',
            name: 'Payroll',
          },
          {
            accountType: 'gcash',
            balance: 2500,
            color: null,
            id: 'wallet-1',
            isActive: true,
            kind: 'wallet',
            name: 'Allowance',
          },
          {
            accountType: 'ewallet',
            balance: 8400,
            color: null,
            id: 'wallet-2',
            isActive: true,
            kind: 'wallet',
            name: 'Wise USD',
          },
        ])}
      />,
    )

    const payrollCard = screen.getByText('Payroll').closest('article')
    const allowanceCard = screen.getByText('Allowance').closest('article')
    const wiseCard = screen.getByText('Wise USD').closest('article')

    expect(payrollCard?.querySelector('img[data-logo="bdo"]')).toBeInTheDocument()
    expect(allowanceCard?.querySelector('img[data-logo="gcash"]')).toBeInTheDocument()
    expect(wiseCard?.querySelector('img[data-logo="wise"]')).toBeInTheDocument()
  })

  it('uses dark-chip styling for pale wordmarks and light-chip styling for standard logos', () => {
    render(
      <AccountSnapshotSection
        report={buildReport([
          {
            accountType: 'maya',
            balance: 1200,
            color: '#111827',
            id: 'wallet-maya',
            isActive: true,
            kind: 'wallet',
            name: 'Maya',
          },
          {
            accountType: 'savings',
            balance: 5000,
            color: '#00B8D4',
            id: 'card-gotyme',
            isActive: true,
            kind: 'card',
            name: 'GoTyme Bank',
          },
          {
            accountType: 'savings',
            balance: 3000,
            color: '#C8102E',
            id: 'card-cimb',
            isActive: true,
            kind: 'card',
            name: 'CIMB',
          },
          {
            accountType: 'debit',
            balance: 9000,
            color: '#08337A',
            id: 'card-bdo',
            isActive: true,
            kind: 'card',
            name: 'BDO',
          },
        ])}
      />,
    )

    for (const key of ['maya', 'gotyme', 'cimb']) {
      const chip = document.querySelector(`img[data-logo="${key}"]`)?.parentElement
      expect(chip).toHaveClass('bg-slate-900')
    }

    const bdoChip = document.querySelector('img[data-logo="bdo"]')?.parentElement
    expect(bdoChip).toHaveClass('bg-white')
  })

  it('renders consistent-width Lucide fallbacks for cash, lent, and custom accounts', () => {
    render(
      <AccountSnapshotSection
        report={buildReport([
          {
            accountType: 'cash',
            balance: 500,
            color: null,
            id: 'cash-1',
            isActive: true,
            kind: 'cash',
            name: 'Cash on Hand',
          },
          {
            accountType: 'lent',
            balance: 1000,
            color: null,
            id: 'lent-1',
            isActive: true,
            kind: 'lent',
            name: 'Lent',
          },
          {
            accountType: 'others',
            balance: 750,
            color: '#123456',
            id: 'wallet-custom',
            isActive: true,
            kind: 'wallet',
            name: 'Custom Vault',
          },
          {
            accountType: 'debit',
            balance: 3200,
            color: '#654321',
            id: 'card-custom',
            isActive: true,
            kind: 'card',
            name: 'Custom Bank Card',
          },
        ])}
      />,
    )

    for (const name of ['Cash on Hand', 'Lent', 'Custom Vault', 'Custom Bank Card']) {
      const article = screen.getByText(name).closest('article')
      expect(article?.querySelector('img[data-logo]')).toBeNull()
      expect(article?.querySelector('svg')).not.toBeNull()
      expect(article?.firstElementChild).toHaveClass('w-14')
    }
  })

  it('preserves archived badge and signed balance alongside an official logo', () => {
    render(
      <AccountSnapshotSection
        report={buildReport([
          {
            accountType: 'credit',
            balance: -4250.5,
            color: '#9E1014',
            id: 'card-archived',
            isActive: false,
            kind: 'card',
            name: 'Old Rewards Card',
          },
        ])}
      />,
    )

    const article = screen.getByText('Old Rewards Card').closest('article')
    expect(article?.querySelector('img[data-logo="bpi"]')).toBeInTheDocument()
    expect(screen.getByText('Archived')).toBeInTheDocument()
    expect(article).toHaveTextContent('-₱4,250.50')
  })
})
