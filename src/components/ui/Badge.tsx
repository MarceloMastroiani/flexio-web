import type { ReactNode } from 'react'

type Tone = 'gray' | 'violet' | 'emerald' | 'amber' | 'rose' | 'sky'

const dots: Record<Tone, string> = {
  gray: 'bg-line',
  violet: 'bg-[#123f3a]',
  emerald: 'bg-[#1e7a45]',
  amber: 'bg-[#c4a056]',
  rose: 'bg-[#c0392b]',
  sky: 'bg-[#3d8f7a]',
}

export function Badge({ tone = 'gray', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-ink">
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dots[tone]}`} aria-hidden="true" />
      {children}
    </span>
  )
}

export const statusTone: Record<string, Tone> = {
  PENDING: 'amber',
  CONFIRMED: 'sky',
  COMPLETED: 'emerald',
  CANCELLED: 'rose',
}

export const methodTone: Record<string, Tone> = {
  CASH: 'emerald',
  TRANSFER: 'sky',
  CARD: 'violet',
  MERCADOPAGO: 'sky',
}
