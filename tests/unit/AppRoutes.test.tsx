import { act, fireEvent, render, screen } from '@testing-library/react'
import { Link, MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router/AppRoutes'

vi.mock('@/features/auth', () => ({ useAuth: () => ({ user: null }) }))
vi.mock('@/features/assistant', () => ({
  AssistantProvider: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('@/app/layouts/AppShell', async () => {
  const { Outlet } = await import('react-router')
  return { default: Outlet }
})
vi.mock('@/app/guards/PublicRoute', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('@/pages/more/More', () => ({ default: () => null }))
vi.mock('@/app/router/routePrefetch', () => {
  const page = async () => ({ default: () => null })
  return {
    prefetchRoute: vi.fn(),
    pageImporters: {
      accounts: page,
      dashboard: page,
      payments: page,
      forgotPassword: page,
      home: page,
      login: page,
      monitoring: page,
      notFound: page,
      profile: page,
      register: page,
      reports: page,
      resetPassword: page,
      terms: page,
      transactions: page,
    },
  }
})

it('updates the browser title when moving between routes', async () => {
  await act(async () => {
    render(
      <MemoryRouter>
        <Link to="/accounts">Accounts</Link>
        <Link to="/payments">Payments</Link>
        <Link to="/transactions">Activity</Link>
        <Link to="/register">Create account</Link>
        <Link to="/missing">Missing page</Link>
        <AppRoutes />
      </MemoryRouter>,
    )
  })
  expect(document.title).toBe('PennyWings')

  for (const [link, label] of [
    ['Accounts', 'Accounts'],
    ['Payments', 'Payments'],
    ['Activity', 'Activity'],
    ['Create account', 'Create account'],
    ['Missing page', 'Page not found'],
  ]) {
    await act(async () => {
      fireEvent.click(screen.getByRole('link', { name: link }))
    })
    expect(document.title).toBe(`${label} — PennyWings`)
  }
})
