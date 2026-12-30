import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import More from '@/pages/more/More'
import { ThemeProvider } from '@/shared/ui/ThemeProvider'
import { ThemeToggle } from '@/shared/ui/ThemeToggle'

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    loading: false,
    profile: { full_name: 'Test User', avatar_url: null },
    user: { email: 'test@example.com' },
  }),
  useSignOutConfirmation: () => vi.fn(),
}))

vi.mock('@/features/assistant', () => ({
  useAssistant: () => ({ openAssistant: vi.fn() }),
}))

type Listener = () => void

const installSystemTheme = (initial: 'light' | 'dark') => {
  let dark = initial === 'dark'
  const listeners = new Set<Listener>()
  const original = window.matchMedia

  window.matchMedia = ((query: string) => ({
    get matches() {
      return query === '(prefers-color-scheme: dark)' && dark
    },
    media: query,
    addEventListener: (_: string, listener: Listener) => listeners.add(listener),
    removeEventListener: (_: string, listener: Listener) => listeners.delete(listener),
  })) as unknown as typeof window.matchMedia

  return {
    setSystemTheme: (next: 'light' | 'dark') => {
      dark = next === 'dark'
      listeners.forEach((listener) => listener())
    },
    restore: () => {
      window.matchMedia = original
    },
  }
}

describe('Appearance selection', () => {
  let system: ReturnType<typeof installSystemTheme>

  beforeEach(() => {
    localStorage.clear()
    document.documentElement.classList.remove('dark')
    document.documentElement.style.colorScheme = ''
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    })
    vi.stubGlobal('IntersectionObserver', class {
      observe() {}
      disconnect() {}
    })
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(16, 80, 64, 48))
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    system?.restore()
    localStorage.clear()
  })

  it('displays System in More even when the resolved device theme is Dark', async () => {
    const user = userEvent.setup()
    system = installSystemTheme('dark')
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/more']}>
          <ThemeProvider>
            <More prefetchRoute={() => {}} />
          </ThemeProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(document.documentElement).toHaveClass('dark')
    const trigger = screen.getByRole('button', { name: 'Appearance: System' })
    expect(trigger).toBeInTheDocument()
    expect(trigger).toHaveTextContent('System')
    expect(trigger).not.toHaveTextContent('Dark')

    await user.click(trigger)
    const dialog = screen.getByRole('dialog', { name: 'Appearance' })
    const radiogroup = within(dialog).getByRole('radiogroup', { name: 'Appearance' })
    const systemRadio = within(radiogroup).getByRole('radio', { name: /System/i })
    const lightRadio = within(radiogroup).getByRole('radio', { name: /Light/i })
    const darkRadio = within(radiogroup).getByRole('radio', { name: /Dark/i })

    expect(systemRadio).toHaveAttribute('aria-checked', 'true')
    expect(systemRadio).toHaveTextContent('Matches your device (Dark)')
    expect(lightRadio).toHaveAttribute('aria-checked', 'false')
    expect(darkRadio).toHaveAttribute('aria-checked', 'false')
    expect(systemRadio).toHaveFocus()

    await user.click(lightRadio)
    expect(lightRadio).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement).not.toHaveClass('dark')
    expect(localStorage.getItem('theme')).toBe('light')
    expect(systemRadio).toHaveAccessibleDescription('Matches your device (Dark)')
    act(() => system.setSystemTheme('light'))
    expect(systemRadio).toHaveAccessibleDescription('Matches your device (Light)')
    act(() => system.setSystemTheme('dark'))
    expect(systemRadio).toHaveAccessibleDescription('Matches your device (Dark)')
    expect(document.documentElement).not.toHaveClass('dark')

    await user.click(darkRadio)
    expect(darkRadio).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('theme')).toBe('dark')

    await user.click(systemRadio)
    expect(systemRadio).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('theme')).toBeNull()

    act(() => system.setSystemTheme('light'))
    expect(document.documentElement).not.toHaveClass('dark')
    expect(systemRadio).toHaveTextContent('Matches your device (Light)')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Appearance' })).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('scrolls the focused selection into view when reopened', async () => {
    const user = userEvent.setup()
    system = installSystemTheme('light')
    const scrollIntoView = vi.fn()
    const original = HTMLElement.prototype.scrollIntoView
    HTMLElement.prototype.scrollIntoView = scrollIntoView
    try {
      render(<ThemeProvider><ThemeToggle expanded /></ThemeProvider>)
      const trigger = screen.getByRole('button', { name: 'Appearance: System' })
      await user.click(trigger)
      await user.keyboard('{End}{Escape}')
      scrollIntoView.mockClear()
      await user.click(trigger)
      const dark = screen.getByRole('radio', { name: 'Dark' })
      expect(dark).toHaveFocus()
      expect(scrollIntoView.mock.contexts).toContain(dark)
      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'instant', block: 'nearest' })
    } finally {
      if (original) HTMLElement.prototype.scrollIntoView = original
      else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
    }
  })

  it('supports arrow-key navigation, Home/End, Space/Enter, Escape, and focus restoration', async () => {
    const user = userEvent.setup()
    system = installSystemTheme('light')
    render(
      <ThemeProvider>
        <ThemeToggle expanded />
      </ThemeProvider>,
    )

    const trigger = screen.getByRole('button', { name: 'Appearance: System' })
    await user.click(trigger)

    const radiogroup = screen.getByRole('radiogroup', { name: 'Appearance' })
    const systemRadio = within(radiogroup).getByRole('radio', { name: /System/i })
    const lightRadio = within(radiogroup).getByRole('radio', { name: /Light/i })
    const darkRadio = within(radiogroup).getByRole('radio', { name: /Dark/i })

    expect(systemRadio).toHaveFocus()

    await user.keyboard('{ArrowDown}')
    expect(lightRadio).toHaveFocus()
    expect(lightRadio).toHaveAttribute('aria-checked', 'true')
    expect(localStorage.getItem('theme')).toBe('light')

    await user.keyboard('{ArrowRight}')
    expect(darkRadio).toHaveFocus()
    expect(darkRadio).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement).toHaveClass('dark')

    await user.keyboard('{ArrowDown}')
    expect(systemRadio).toHaveFocus()
    expect(systemRadio).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement).not.toHaveClass('dark')

    await user.keyboard('{ArrowUp}')
    expect(darkRadio).toHaveFocus()
    expect(darkRadio).toHaveAttribute('aria-checked', 'true')

    await user.keyboard('{Home}')
    expect(systemRadio).toHaveFocus()
    expect(systemRadio).toHaveAttribute('aria-checked', 'true')

    await user.keyboard('{End}')
    expect(darkRadio).toHaveFocus()
    expect(darkRadio).toHaveAttribute('aria-checked', 'true')

    await user.keyboard('{ArrowLeft}')
    expect(lightRadio).toHaveFocus()
    expect(lightRadio).toHaveAttribute('aria-checked', 'true')

    await user.keyboard('{Enter}')
    expect(lightRadio).toHaveAttribute('aria-checked', 'true')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Appearance' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Appearance: Light' })).toHaveFocus()
  })

  it('exposes accessible name and tooltip on collapsed sidebar trigger', async () => {
    const user = userEvent.setup()
    system = installSystemTheme('dark')
    render(
      <ThemeProvider>
        <ThemeToggle expanded={false} />
      </ThemeProvider>,
    )

    const trigger = screen.getByRole('button', { name: 'Appearance: System' })
    await user.hover(trigger)
    const tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveTextContent('Appearance: System')
    expect(trigger).toHaveAttribute('aria-describedby', tooltip.id)

    await user.click(trigger)
    const dialog = screen.getByRole('dialog', { name: 'Appearance' })
    await user.click(within(dialog).getByRole('radio', { name: /Light/i }))
    await user.click(within(dialog).getByRole('button', { name: 'Close appearance dialog' }))

    const updatedTrigger = screen.getByRole('button', { name: 'Appearance: Light' })
    expect(updatedTrigger).toHaveFocus()
  })

  it('still updates selection in memory when storage writes fail', async () => {
    const user = userEvent.setup()
    system = installSystemTheme('light')
    const blocked = () => {
      throw new DOMException('Blocked', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked)

    render(
      <ThemeProvider>
        <ThemeToggle expanded />
      </ThemeProvider>,
    )

    await user.click(screen.getByRole('button', { name: 'Appearance: System' }))
    const dialog = screen.getByRole('dialog', { name: 'Appearance' })
    await user.click(within(dialog).getByRole('radio', { name: /Dark/i }))

    expect(within(dialog).getByRole('radio', { name: /Dark/i })).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement).toHaveClass('dark')

    await user.click(within(dialog).getByRole('radio', { name: /System/i }))
    expect(within(dialog).getByRole('radio', { name: /System/i })).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement).not.toHaveClass('dark')

    await user.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Appearance: System' })).toBeInTheDocument()
  })
})
