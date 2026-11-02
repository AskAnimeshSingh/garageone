import { cn } from '@/shared/utils/cn'
import type { ReactNode } from 'react'

export function Card({
  children,
  className,
  title,
  action,
}: {
  children: ReactNode
  className?: string
  title?: string
  action?: ReactNode
}) {
  return (
    <section className={cn('rounded-lg border border-steel-200 bg-white', className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-steel-100 px-4 py-3">
          {title ? <h2 className="text-sm font-semibold text-steel-900">{title}</h2> : <span />}
          {action}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  )
}
