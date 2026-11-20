import { cn } from '@/shared/utils/cn'
import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

const variants: Record<Variant, string> = {
  primary:
    'bg-[var(--app-button)] text-white hover:bg-[var(--app-button-hover)] shadow-sm',
  secondary:
    'bg-white text-[var(--app-text)] border border-[var(--app-border)] hover:bg-[var(--app-bg)]',
  ghost: 'bg-transparent text-[var(--app-muted)] hover:bg-[var(--app-bg)] hover:text-[var(--app-text)]',
  danger: 'bg-danger-500 text-white hover:bg-red-700',
  accent:
    'bg-[var(--app-button)] text-white hover:bg-[var(--app-button-hover)] shadow-sm',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
  lg: 'h-11 px-5 text-sm',
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-md font-medium transition disabled:opacity-50 disabled:pointer-events-none',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  )
}
