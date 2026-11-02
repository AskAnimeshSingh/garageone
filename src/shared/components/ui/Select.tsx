import { cn } from '@/shared/utils/cn'
import type { SelectHTMLAttributes } from 'react'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
  options: Array<{ value: string; label: string }>
}

export function Select({ className, label, error, options, id, ...props }: SelectProps) {
  const selectId = id ?? props.name
  return (
    <label className="block space-y-1.5">
      {label && <span className="text-sm font-medium text-steel-700">{label}</span>}
      <select
        id={selectId}
        className={cn(
          'w-full h-10 rounded-md border border-steel-200 bg-white px-3 text-sm text-steel-900 outline-none transition focus:border-steel-500 focus:ring-2 focus:ring-steel-200',
          error && 'border-danger-500',
          className,
        )}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && <span className="text-xs text-danger-500">{error}</span>}
    </label>
  )
}
