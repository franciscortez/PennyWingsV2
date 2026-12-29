import { ChevronDown } from 'lucide-react'
import { useLayoutEffect } from 'react'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'

const termsSections = [
  {
    id: 'acceptance-of-terms',
    title: 'Acceptance of terms',
    paragraphs: [
      'By creating an account, signing in, or using PennyWings, you agree to follow these Terms and Conditions. If you do not agree, you should not access or use the service.',
      'These terms apply to the PennyWings website, dashboard, tools, and related features made available to you.',
    ],
  },
  {
    id: 'what-pennywings-provides',
    title: 'What PennyWings provides',
    paragraphs: [
      'PennyWings is a personal finance tracking application for organizing accounts, transactions, budgets, goals, reports, and shared finance records.',
      'PennyWings is not a bank, broker, lender, tax adviser, investment adviser, or legal adviser. The service is intended to help you review and organize information that you or your members enter.',
    ],
  },
  {
    id: 'user-accounts-and-security',
    title: 'User accounts and security',
    paragraphs: [
      'You are responsible for providing accurate account information, keeping your login credentials secure, and monitoring activity under your account.',
      'You should notify the project owner or support contact if you believe your account has been accessed without permission.',
    ],
  },
  {
    id: 'financial-data-and-records',
    title: 'Financial data and user-entered records',
    paragraphs: [
      'PennyWings stores financial records that users enter or manage, including account groups, balances, transactions, budgets, goals, and related notes.',
      'The accuracy of this data depends on the information entered by you and your authorized members. PennyWings does not independently verify every financial record.',
    ],
  },
  {
    id: 'budgets-goals-reports-and-limitations',
    title: 'Budgets, goals, reports, and accuracy limitations',
    paragraphs: [
      'Budgets, goals, summaries, charts, and reports are provided for planning and informational purposes only.',
      'Calculations may be affected by delayed entries, incomplete records, user error, system changes, or other limitations. You should review important financial decisions with qualified professionals.',
    ],
  },
  {
    id: 'shared-accounts-and-permissions',
    title: 'Shared accounts and member permissions',
    paragraphs: [
      'PennyWings may allow users to invite or manage members in shared account spaces. Account owners are responsible for choosing appropriate roles and permissions.',
      'Members may be able to view, add, update, or remove information depending on the access granted to them. Only invite people you trust to handle the relevant finance records.',
    ],
  },
  {
    id: 'account-deletion-and-data-removal',
    title: 'Account deletion and data removal',
    paragraphs: [
      'You may request or initiate account deletion where the application makes that feature available. Deletion may remove profile information, account records, transactions, and related user data.',
      'Some information may remain for a limited period in backups, logs, audit records, security records, or where retention is required for legal, operational, or fraud-prevention reasons.',
    ],
  },
  {
    id: 'prohibited-use',
    title: 'Prohibited use',
    paragraphs: [
      'You may not use PennyWings for unlawful activity, unauthorized access, harassment, abuse, fraud, spam, malware distribution, reverse engineering, or attempts to disrupt the service.',
      'You may not misrepresent your identity, interfere with other users, bypass security controls, or upload content that you do not have the right to provide.',
    ],
  },
  {
    id: 'service-availability-and-changes',
    title: 'Service availability and changes',
    paragraphs: [
      'PennyWings may be updated, changed, paused, or discontinued as the product evolves. Features may be added, removed, limited, or modified without prior notice.',
      'The service may occasionally be unavailable because of maintenance, hosting issues, network problems, security events, or other circumstances outside reasonable control.',
    ],
  },
  {
    id: 'limitation-of-liability',
    title: 'Limitation of liability',
    paragraphs: [
      'PennyWings is provided on an as-is and as-available basis. To the maximum extent permitted by law, no guarantee is made that the service will be uninterrupted, error-free, or perfectly accurate.',
      'To the maximum extent permitted by law, PennyWings and its operators are not liable for indirect, incidental, special, consequential, or punitive damages, including financial loss caused by reliance on user-entered records or reports.',
    ],
  },
  {
    id: 'privacy-and-data-handling-summary',
    title: 'Privacy and data handling summary',
    paragraphs: [
      'PennyWings collects and processes account information and finance records needed to provide the application. Access to user data should be limited to what is necessary for product operation, support, security, and maintenance.',
      'No internet service can promise absolute security. You should avoid entering unnecessary sensitive information and should keep your account credentials private.',
    ],
  },
  {
    id: 'contact-and-update-notice',
    title: 'Contact and update notice',
    paragraphs: [
      'These terms may be updated as PennyWings changes. When updates are posted, continued use of the service means you accept the updated terms.',
      'Questions about these terms should be directed to the PennyWings project owner or the support channel made available with the application.',
    ],
  },
]

export function TermsContentSection() {
  const wide = useMediaQuery('(min-width: 62rem)')
  useLayoutEffect(() => {
    const id = window.location.hash.slice(1)
    if (!termsSections.some(section => section.id === id)) return
    const target = document.getElementById(id)
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [])

  return (
    <div className="terms-reader">
      <details className="terms-index" open={wide}>
        <summary>On this page <ChevronDown size={19} aria-hidden="true" /></summary>
        <nav aria-label="Terms sections">
          {termsSections.map(({ id, title }, index) => (
            <a key={id} href={`#${id}`}>
              <span aria-hidden="true">{index + 1}</span>
              {title}
            </a>
          ))}
        </nav>
      </details>
      <div className="terms-copy">
        <aside>
          <h2>Legal review notice</h2>
          <p>This is a production-oriented draft for product use and should be reviewed by qualified counsel before launch or public reliance.</p>
        </aside>
        {termsSections.map(({ id, title, paragraphs }, index) => (
          <article key={id} id={id} tabIndex={-1}>
            <h2><span>{index + 1}.</span> {title}</h2>
            {paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
          </article>
        ))}
      </div>
    </div>
  )
}
