import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'danger' | 'dangerSoft' | 'caution' | 'ghost' | 'outline' | 'plain'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'sm' | 'md'
  loading?: boolean
  children: ReactNode
}

const variants: Record<Variant, string> = {
  primary: 'bg-field text-sheet hover:bg-brand-500 focus-visible:ring-field/40',
  secondary: 'bg-surface-2 text-ink hover:bg-[#dce7e3] focus-visible:ring-field/30 border border-line',
  danger: 'bg-[#6e2424] text-sheet hover:bg-[#8a3030] focus-visible:ring-[#6e2424]/40',
  dangerSoft: 'bg-[#f8e8e4] text-[#6e2424] border border-[#e2b2aa] hover:bg-[#f3ddd7] focus-visible:ring-[#6e2424]/30',
  caution: 'bg-[#f4e7c8] text-[#6b4e12] border border-[#e2d0a0] hover:bg-[#efe0b8] focus-visible:ring-[#6b4e12]/30',
  ghost: 'bg-surface-2 text-ink border border-line hover:bg-[#dce7e3] focus-visible:ring-field/30',
  outline: 'bg-paper text-field border border-field hover:bg-brand-950 focus-visible:ring-field/40',
  plain: 'bg-paper text-ink border border-line hover:bg-surface-2 focus-visible:ring-field/30',
}

const sizes = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
}

export function Button({ variant = 'primary', size = 'md', loading, disabled, children, className = '', ...rest }: ButtonProps) {
  return (
    <button
      className={`inline-flex cursor-pointer items-center justify-center rounded-xl font-semibold focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  )
}
