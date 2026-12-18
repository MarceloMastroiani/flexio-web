import type { Delta, SummaryMetric } from '../../types'
import { Card } from '../ui/Feedback'

export function StatCard({
  label,
  value,
  delta,
  hint,
  emphasis = false,
}: {
  label: string
  value: string
  delta?: Delta | null
  icon?: string
  hint?: string
  emphasis?: boolean
}) {
  const change =
    delta && delta.changePct !== null ? (
      <p className={`mt-2 text-xs font-medium ${emphasis ? 'text-[#d7ebe4]' : delta.changePct >= 0 ? 'text-[#1e7a45]' : 'text-[#c0392b]'}`} title={`Anterior: ${delta.previous}`}>
        {delta.changePct >= 0 ? '▲' : '▼'} {Math.abs(delta.changePct).toFixed(1)}%{' '}
        <span className={emphasis ? 'text-[#c5ddd6]' : 'text-muted'}>vs período anterior</span>
      </p>
    ) : delta ? (
      <p className={`mt-2 text-[11px] ${emphasis ? 'text-[#c5ddd6]' : 'text-muted'}`}>Sin período previo comparable</p>
    ) : null

  if (emphasis) {
    return (
      <div className="rounded-2xl border border-[#0d332f] bg-[linear-gradient(145deg,#123f3a_0%,#1a524c_100%)] p-5 text-[#f3f6f4] sm:col-span-2">
        <p className="text-xs font-medium text-[#c5ddd6]">{label}</p>
        <p className="mt-2 font-[Petrona,serif] text-4xl font-medium tracking-tight">{value}</p>
        {change}
        {hint && <p className="mt-1 text-[11px] text-[#c5ddd6]">{hint}</p>}
      </div>
    )
  }

  return (
    <Card className="p-4">
      <div className="text-xs text-muted">{label}</div>
      <p className="mt-2 font-[Petrona,serif] text-3xl font-medium tracking-tight text-ink">{value}</p>
      {change}
      {hint && <p className="mt-1 text-[11px] text-muted">{hint}</p>}
    </Card>
  )
}

export function MetricCard({
  label,
  metric,
  format,
  icon,
  emphasis = false,
}: {
  label: string
  metric: SummaryMetric | null
  format: (n: number) => string
  icon?: string
  emphasis?: boolean
}) {
  if (metric === null) return <StatCard label={label} value="—" icon={icon} emphasis={emphasis} />
  if (typeof metric === 'number') {
    return <StatCard label={label} value={format(metric)} icon={icon} emphasis={emphasis} />
  }
  return <StatCard label={label} value={format(metric.value)} delta={metric} icon={icon} emphasis={emphasis} />
}
