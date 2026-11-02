import { cn } from '@/shared/utils/cn'
import type { InputHTMLAttributes } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
}

export function Input({ className, label, error, hint, id, ...props }: InputProps) {
  const inputId = id ?? props.name
  return (
    <label className="block space-y-1.5">
      {label && <span className="text-sm font-medium text-steel-700">{label}</span>}
      <input
        id={inputId}
        className={cn(
          'w-full h-10 rounded-md border border-steel-200 bg-white px-3 text-sm text-steel-900 outline-none transition placeholder:text-steel-400 focus:border-steel-500 focus:ring-2 focus:ring-steel-200',
          error && 'border-danger-500 focus:border-danger-500 focus:ring-red-100',
          className,
        )}
        {...props}
      />
      {error ? (
        <span className="text-xs text-danger-500">{error}</span>
      ) : hint ? (
        <span className="text-xs text-steel-500">{hint}</span>
      ) : null}
    </label>
  )
}
