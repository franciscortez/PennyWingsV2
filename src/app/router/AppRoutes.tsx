import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'

import AppShell from '@/app/layouts/AppShell'
import More from '@/pages/more/More'
import PublicRoute from '@/app/guards/PublicRoute'
import { PageLoader } from '@/shared/ui'
import { AssistantProvider } from '@/features/assistant'
import { useAuth } from '@/features/auth'
import { pageImporters, prefetchRoute } from '@/app/router/routePrefetch'

const Accounts = lazy(pageImporters.accounts)
const Dashboard = lazy(pageImporters.dashboard)
const Payments = lazy(pageImporters.payments)
const ForgotPassword = lazy(pageImporters.forgotPassword)
const Home = lazy(pageImporters.home)
const Login = lazy(pageImporters.login)
const Monitoring = lazy(pageImporters.monitoring)
const Notifications = lazy(pageImporters.notifications)
const NotFound = lazy(pageImporters.notFound)
const Profile = lazy(pageImporters.profile)
const Register = lazy(pageImporters.register)
const Reports = lazy(pageImporters.reports)
const ResetPassword = lazy(pageImporters.resetPassword)
const TermsAndConditions = lazy(pageImporters.terms)
const Transactions = lazy(pageImporters.transactions)

const routeTitles = new Map([
  ['/dashboard', 'Dashboard'],
  ['/accounts', 'Accounts'],
  ['/payments', 'Payments'],
  ['/debts', 'Payments'],
  ['/recurring', 'Payments'],
  ['/notifications', 'Notifications'],
  ['/transactions', 'Activity'],
  ['/more', 'More'],
  ['/profile', 'Settings'],
  ['/reports', 'Reports'],
  ['/monitoring', 'Budgets & Goals'],
  ['/login', 'Sign in'],
  ['/signup', 'Create account'],
  ['/register', 'Create account'],
  ['/forgot-password', 'Forgot password'],
  ['/reset-password', 'Reset password'],
  ['/terms-and-conditions', 'Terms and conditions'],
])

function LegacyPaymentsLink({ view }: { view: 'debts' | 'recurring' }) {
  const { hash, search, state } = useLocation()
  const params = new URLSearchParams(search)
  params.set('view', view)
  return <Navigate to={{ pathname: '/payments', search: params.toString(), hash }} state={state} replace />
}

export function AppRoutes() {
  const { user } = useAuth()
  const { pathname } = useLocation()

  useEffect(() => {
    const path = pathname.toLowerCase().replace(/\/+$/, '')
    const title = routeTitles.get(path) ?? 'Page not found'
    document.title = path ? `${title} — PennyWings` : 'PennyWings'
  }, [pathname])

  return (
    <AssistantProvider key={user?.id ?? 'anonymous'}>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route
            path="/"
            element={
              <PublicRoute>
                <Home />
              </PublicRoute>
            }
          />

          {/* One persistent shell for every signed-in page. */}
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/accounts" element={<Accounts />} />
            <Route path="/payments" element={<Payments />} />
            <Route path="/debts" element={<LegacyPaymentsLink view="debts" />} />
            <Route path="/recurring" element={<LegacyPaymentsLink view="recurring" />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/more" element={<More prefetchRoute={prefetchRoute} />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/monitoring" element={<Monitoring />} />
          </Route>

          <Route
            path="/login"
            element={
              <PublicRoute>
                <Login />
              </PublicRoute>
            }
          />
          <Route
            path="/signup"
            element={
              <PublicRoute>
                <Register />
              </PublicRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicRoute>
                <Register />
              </PublicRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <PublicRoute>
                <ForgotPassword />
              </PublicRoute>
            }
          />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/terms-and-conditions" element={<TermsAndConditions />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </AssistantProvider>
  )
}
