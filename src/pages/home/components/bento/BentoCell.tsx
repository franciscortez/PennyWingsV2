import type { ReactNode } from 'react'
import { twMerge } from 'tailwind-merge'

import { Reveal } from '@/pages/home/components/Reveal'

type BentoTone = 'white' | 'tint' | 'deep' | 'dots'

const toneClasses: Record<BentoTone, { cell: string; body: string }> = {
  white: {
    cell: 'border border-pink-100 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-50',
    body: 'text-slate-600 dark:text-slate-300',
  },
  tint: {
    cell: 'bg-pink-100 dark:bg-pink-900/30 text-slate-950 dark:text-slate-50',
    body: 'text-slate-700 dark:text-slate-200',
  },
  deep: {
    cell: 'bg-pink-900 text-white',
    body: 'text-pink-100',
  },
  dots: {
    cell: 'border border-pink-100 dark:border-slate-700 bg-paper dark:bg-slate-950 bg-[radial-gradient(var(--color-pink-200)_1px,transparent_1px)] dark:bg-[radial-gradient(var(--color-slate-800)_1px,transparent_1px)] [background-size:18px_18px] text-slate-950 dark:text-slate-50',
    body: 'text-slate-600 dark:text-slate-300',
  },
}

type BentoCellProps = {
  title: string
  body: string
  tone?: BentoTone
  className?: string
  delay?: number
  children: ReactNode
}

export function BentoCell({
  title,
  body,
  tone = 'white',
  className,
  delay,
  children,
}: BentoCellProps) {
  const classes = toneClasses[tone]

  return (
    <Reveal delay={delay} className={twMerge('flex', className)}>
      <article
        className={twMerge(
          'flex w-full min-w-0 flex-col gap-8 rounded-[2rem] p-6 sm:p-8',
          classes.cell,
        )}
      >
        <div>
          <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
          <p className={twMerge('mt-2 max-w-[44ch] text-[15px] leading-relaxed', classes.body)}>
            {body}
          </p>
        </div>
        <div className="mt-auto">{children}</div>
      </article>
    </Reveal>
  )
}
