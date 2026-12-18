import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react'

const baseField =
  'w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink placeholder:text-muted outline-none transition-colors focus:border-field focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-field'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className = '', ...rest }, ref) => (
    <input ref={ref} className={`${baseField} h-10 ${className}`} {...rest} />
  ),
)
Input.displayName = 'Input'

export { Select } from './Select'

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className = '', ...rest }, ref) => (
    <textarea ref={ref} className={`${baseField} min-h-24 py-2.5 ${className}`} {...rest} />
  ),
)
Textarea.displayName = 'Textarea'

export function Field({ label, children, hint, required, className = '' }: { label: string; children: React.ReactNode; hint?: string; required?: boolean; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-xs font-medium text-muted">
        {label}
        {required && <span className="text-[#6e2424]"> *</span>}
      </span>
      {children}
      {hint && <span className="text-[11px] text-muted">{hint}</span>}
    </label>
  )
}
