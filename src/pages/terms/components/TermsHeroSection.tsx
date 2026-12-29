import { Link } from 'react-router'
import { PennyWingsMark } from '@/shared/ui/PennyWingsMark'

export function TermsHeroSection() {
  return (
    <>
      <header className="public-bar">
        <Link to="/" className="public-brand" aria-label="Go to PennyWings home">
          <PennyWingsMark /> PennyWings
        </Link>
        <nav aria-label="Terms page navigation">
          <Link to="/">Home</Link>
          <Link to="/login">Login</Link>
        </nav>
      </header>
      <div className="terms-intro">
        <p className="terms-meta">
          <strong>Production-oriented draft</strong>
          <span>Last updated: <time dateTime="2026-07-10">July 10, 2026</time></span>
        </p>
        <h1>Terms and Conditions</h1>
        <p>These terms explain how PennyWings should be used, what the app provides, and the responsibilities that come with managing personal finance records in your account.</p>
      </div>
    </>
  )
}
