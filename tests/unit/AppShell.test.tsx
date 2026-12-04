import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { Link, MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import AppShell from '@/app/layouts/AppShell'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const guardMounts = vi.fn()
const sidebarMounts = vi.fn()

vi.mock('@/app/guards/ProtectedRoute', () => ({
  default: function GuardStub({ children }: { children: React.ReactNode }) {
    useEffect(() => {
      guardMounts()
    }, [])
    return <>{children}</>
  },
}))

vi.mock('@/app/layouts/Sidebar', () => ({
  Sidebar: function SidebarStub({ onToggleSidebar, sidebarOpen }: {
    onToggleSidebar: () => void
    sidebarOpen: boolean
  }) {
    useEffect(() => {
      sidebarMounts()
    }, [])
    return <aside data-testid="sidebar"><button onClick={onToggleSidebar} aria-expanded={sidebarOpen}>Toggle sidebar</button></aside>
  },
}))

vi.mock('@/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({
    loading: false,
    profile: null,
    signOut: vi.fn(),
    user: { email: 'ana@example.test' },
  }),
}))
vi.mock('@/features/assistant/hooks/useAssistant', () => ({
  useAssistant: () => ({ openAssistant: vi.fn() }),
}))
vi.mock('@/features/profile/hooks/useSidebarInfo', () => ({ useSidebarInfo: () => ({}) }))
vi.mock('@/shared/lib/alert', () => ({ alerts: { confirmLogout: vi.fn() } }))
vi.mock('@/features/assistant', () => ({ AssistantWidget: () => null }))

const renderShell = (initialPath = '/dashboard') =>
  render(
    <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route element={<AppShell />}>
          <Route
            path="/dashboard"
            element={
              <div>
                <h1>Dashboard page</h1>
                <Link to="/accounts">Go to accounts</Link>
              </div>
            }
          />
          <Route
            path="/accounts"
            element={
              <div>
                <h1>Accounts page</h1>
                <Link to="/dashboard">Go to dashboard</Link>
              </div>
            }
          />
        </Route>
      </Routes>
    </MemoryRouter>
    </QueryClientProvider>,
  )

describe('AppShell', () => {
  beforeEach(() => {
    guardMounts.mockClear()
    sidebarMounts.mockClear()
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
  })

  it('renders the routed page inside a single main landmark', async () => {
    renderShell()

    expect(await screen.findByRole('heading', { name: 'Dashboard page' })).toBeInTheDocument()
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getByRole('main')).toContainElement(
      screen.getByRole('heading', { name: 'Dashboard page' }),
    )
  })

  it('offers a keyboard skip link to the main landmark', async () => {
    const user = userEvent.setup()
    renderShell()

    await user.tab()
    const skipLink = screen.getByRole('link', { name: 'Skip to main content' })
    expect(skipLink).toHaveFocus()
    const main = screen.getByRole('main')
    expect(skipLink).toHaveAttribute('href', `#${main.id}`)
    expect(main).toHaveAttribute('tabindex', '-1')
  })

  it('toggles the sidebar when storage access throws', async () => {
    const user = userEvent.setup()
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Storage denied', 'SecurityError')
    })
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage denied', 'SecurityError')
    })

    try {
      renderShell()
      const toggle = screen.getByRole('button', { name: 'Toggle sidebar' })
      expect(toggle).toHaveAttribute('aria-expanded', 'false')
      await user.click(toggle)
      expect(toggle).toHaveAttribute('aria-expanded', 'true')
    } finally {
      read.mockRestore()
      write.mockRestore()
    }
  })

  it('keeps the same sidebar node and mounts the guard once across navigation', async () => {
    const user = userEvent.setup()
    renderShell()

    const sidebarBefore = await screen.findByTestId('sidebar')
    await user.click(screen.getByRole('link', { name: 'Go to accounts' }))
    expect(await screen.findByRole('heading', { name: 'Accounts page' })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Go to dashboard' }))
    expect(await screen.findByRole('heading', { name: 'Dashboard page' })).toBeInTheDocument()

    expect(screen.getByTestId('sidebar')).toBe(sidebarBefore)
    expect(sidebarMounts).toHaveBeenCalledTimes(1)
    expect(guardMounts).toHaveBeenCalledTimes(1)
  })

  it('re-keys the page wrapper per route so the enter animation replays', async () => {
    const user = userEvent.setup()
    renderShell()

    const first = (await screen.findByRole('heading', { name: 'Dashboard page' }))
      .closest('.route-enter') as HTMLElement
    expect(first).not.toBeNull()

    await user.click(screen.getByRole('link', { name: 'Go to accounts' }))
    const second = (await screen.findByRole('heading', { name: 'Accounts page' }))
      .closest('.route-enter') as HTMLElement

    expect(second).not.toBeNull()
    expect(second).not.toBe(first)
    expect(first.isConnected).toBe(false)
  })

  it('scrolls to the top when the route changes', async () => {
    const user = userEvent.setup()
    renderShell()
    await screen.findByRole('heading', { name: 'Dashboard page' })
    vi.mocked(window.scrollTo).mockClear()

    await act(async () => {
      await user.click(screen.getByRole('link', { name: 'Go to accounts' }))
    })

    expect(window.scrollTo).toHaveBeenCalledWith({ behavior: 'instant', left: 0, top: 0 })
  })
})
