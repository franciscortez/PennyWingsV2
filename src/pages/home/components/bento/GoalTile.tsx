import { Link2 } from 'lucide-react'
import { motion } from 'motion/react'

import { reportCurrency } from '@/shared/lib/currency'
import { BentoCell } from '@/pages/home/components/bento/BentoCell'
import { mockGoal } from '@/pages/home/lib/landingMock'

export function GoalTile({ className, delay }: { className?: string; delay?: number }) {
  const progress = mockGoal.current / mockGoal.target

  return (
    <BentoCell
      tone="dots"
      className={className}
      delay={delay}
      title="Goals that follow a balance"
      body="Link a savings goal to a card or e-wallet and its progress moves when the balance does."
    >
      <div className="rounded-[1.25rem] border border-pink-100 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-wing">
        <div className="flex items-start justify-between gap-3">
          <p className="font-semibold text-slate-950 dark:text-slate-50">{mockGoal.name}</p>
          <p className="font-geist-mono text-xs font-medium tabular-nums text-slate-600 dark:text-slate-300">
            {mockGoal.daysLeft} days left
          </p>
        </div>

        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-pink-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-pink-900 dark:text-pink-300">
          <Link2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Linked to {mockGoal.linkedAccount}
        </p>

        <div
          className="mt-5 h-2.5 overflow-hidden rounded-full bg-pink-100 dark:bg-pink-900/30"
          role="progressbar"
          aria-label={`${mockGoal.name} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <motion.div
            className="h-full origin-left rounded-full bg-pink-700 dark:bg-pink-400"
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: progress }}
            viewport={{ once: true }}
            transition={{ type: 'spring', stiffness: 50, damping: 16 }}
          />
        </div>

        <p className="mt-3 font-geist-mono text-sm tabular-nums text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-slate-950 dark:text-slate-50">
            {reportCurrency.format(mockGoal.current)}
          </span>{' '}
          of {reportCurrency.format(mockGoal.target)}
        </p>
      </div>
    </BentoCell>
  )
}
