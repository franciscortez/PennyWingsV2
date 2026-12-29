import { ArrowLeft, ChevronRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router'

import { useAuth } from '@/features/auth'
import { usePublicTheme } from '@/shared/hooks/usePublicTheme'
import { PageLoader } from '@/shared/ui'
import { PennyWingsMark } from '@/shared/ui/PennyWingsMark'
import '@/styles/public-pages.css'

export default function NotFound() {
  const { loading, user } = useAuth()
  const navigate = useNavigate()
  const theme = usePublicTheme()
  const home = user ? '/dashboard' : '/'

  if (loading) return <PageLoader />

  return (
    <main className="pw-public" data-theme={theme}>
      <div className="public-width missing-layout">
        <header className="public-bar">
          <Link className="public-brand" to={home}><PennyWingsMark /> PennyWings</Link>
          <Link to={user ? '/dashboard' : '/login'}>{user ? 'Dashboard' : 'Sign In'}</Link>
        </header>
        <section className="missing-copy">
          <div>
            <p className="missing-code">404 · Page not found</p>
            <h1>This page flew off course.</h1>
            <p>The link may be out of date. Check the address or choose where to go next.</p>
            <div className="missing-actions">
              <Link className="public-action" to={home}>{user ? 'Back to Dashboard' : 'Back to Home'}</Link>
              {window.history.length > 1 && (
                <button type="button" onClick={() => navigate(-1)}>
                  <ArrowLeft size={18} aria-hidden="true" /> Go Back
                </button>
              )}
            </div>
          </div>
          <nav aria-label="Other destinations">
            <Link to="/dashboard">
              <span>Find your dashboard<small>Review balances, cards, and recent activity.</small></span>
              <ChevronRight size={20} aria-hidden="true" />
            </Link>
            <Link to="/">
              <span>Visit PennyWings<small>Return to the public home page.</small></span>
              <ChevronRight size={20} aria-hidden="true" />
            </Link>
          </nav>
        </section>
      </div>
    </main>
  )
}
