import { Link } from 'react-router'
import { PennyWingsMark } from '@/shared/ui/PennyWingsMark'

export function TermsFooterSection() {
  return (
    <footer className="terms-footer">
      <div className="public-bar">
        <div>
          <h2>Back to PennyWings</h2>
          <p>Return to the public site or sign in to continue managing your accounts, budgets, goals, and reports.</p>
        </div>
        <nav aria-label="Continue with PennyWings">
          <Link to="/">Home</Link>
          <Link to="/signup" className="public-action">Create Account</Link>
        </nav>
      </div>
      <div className="public-bar">
        <Link to="/" className="public-brand"><PennyWingsMark /> PennyWings Budget</Link>
        <p>© {new Date().getFullYear()} PennyWings. All rights reserved.</p>
      </div>
    </footer>
  )
}
