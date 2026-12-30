import { Link } from 'react-router'

import { navLinks } from '@/pages/home/lib/landingContent'
import { PennyWingsMark } from '@/shared/ui/PennyWingsMark'

const linkClassName =
  'inline-flex min-h-6 items-center rounded-full text-sm text-slate-600 dark:text-slate-300 transition-colors hover:text-pink-900 dark:hover:text-pink-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-800 dark:focus-visible:outline-pink-300'

export function FooterSection() {
  return (
    <footer className="border-t border-pink-100 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 md:grid-cols-12">
        <div className="md:col-span-5">
          <Link
            to="/"
            className="inline-flex min-h-6 items-center gap-2 rounded-full text-lg font-semibold tracking-tight text-slate-950 dark:text-slate-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-800 dark:focus-visible:outline-pink-300"
          >
            <PennyWingsMark className="h-8 w-11" />
            PennyWings
          </Link>
          <p className="mt-4 max-w-[36ch] text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            A calm place for every peso: cards, e-wallets, cash and money
            you&apos;ve lent.
          </p>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 md:col-span-7 md:grid-cols-3">
          <div>
            <p className="text-sm font-semibold text-slate-950 dark:text-slate-50">Product</p>
            <ul className="mt-4 space-y-3">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className={linkClassName}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-950 dark:text-slate-50">Account</p>
            <ul className="mt-4 space-y-3">
              <li>
                <Link to="/signup" className={linkClassName}>
                  Start free
                </Link>
              </li>
              <li>
                <Link to="/login" className={linkClassName}>
                  Sign in
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-950 dark:text-slate-50">Legal</p>
            <ul className="mt-4 space-y-3">
              <li>
                <Link to="/terms-and-conditions" className={linkClassName}>
                  Terms and conditions
                </Link>
              </li>
            </ul>
          </div>
        </nav>
      </div>

      <div className="mx-auto mt-12 max-w-7xl border-t border-pink-100 dark:border-slate-700 pt-6 text-sm text-slate-600 dark:text-slate-300">
        &copy; {new Date().getFullYear()} PennyWings. All rights reserved.
      </div>
    </footer>
  )
}
