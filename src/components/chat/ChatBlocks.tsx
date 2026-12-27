import type { AiChatBlock } from '../../types'
import {
  buildHeatmapMatrix,
  formatChatCell,
  formatCount,
  formatMetricValue,
} from '../../lib/aiChat'
import { formatMoney, formatPct } from '../../lib/format'
import { SeriesChart } from '../reports/SeriesChart'
import { Heatmap } from '../reports/Heatmap'

type MetricCardsBlock = Extract<AiChatBlock, { type: 'metric_cards' }>
type TableBlock = Extract<AiChatBlock, { type: 'table' }>
type TimeSeriesBlock = Extract<AiChatBlock, { type: 'time_series' }>
type HeatmapBlock = Extract<AiChatBlock, { type: 'heatmap' }>

const SERIES_COLORS = ['#123f3a', '#3d8f7a', '#c4a056', '#6e2424']

const blockHeading = 'mb-3 m-0 text-xs font-semibold uppercase tracking-[0.08em] text-muted'

function MetaLine({
  from,
  to,
  timezone,
}: {
  from?: string | undefined
  to?: string | undefined
  timezone?: string | undefined
}) {
  if (!from && !to && !timezone) return null
  return (
    <p className="mt-3 flex flex-wrap gap-x-2 text-[11px] text-muted">
      {from && to && (
        <span>
          {from} → {to}
        </span>
      )}
      {from && !to && <span>Desde {from}</span>}
      {timezone && <span>Zona {timezone}</span>}
    </p>
  )
}

export function ChatBlocks({ blocks }: { blocks: AiChatBlock[] }) {
  if (blocks.length === 0) return null
  return (
    <div className="mt-3 flex flex-col gap-3">
      {blocks.map((block, index) => (
        <ChatBlock key={`${block.type}-${index}`} block={block} />
      ))}
    </div>
  )
}

function ChatBlock({ block }: { block: AiChatBlock }) {
  switch (block.type) {
    case 'metric_cards':
      return <MetricCards block={block} />
    case 'table':
      return <DataTable block={block} />
    case 'time_series':
      return <TimeSeries block={block} />
    case 'heatmap':
      return <DemandHeatmap block={block} />
  }
}

function MetricCards({ block }: { block: MetricCardsBlock }) {
  const cols =
    block.metrics.length <= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2 xl:grid-cols-4'

  return (
    <section className="rounded-xl border border-line bg-paper p-4">
      {block.title && <h4 className={blockHeading}>{block.title}</h4>}
      <div className={`grid gap-3 ${cols}`}>
        {block.metrics.map((metric) => (
          <div key={metric.key} className="rounded-lg bg-surface-2/70 p-3">
            <p className="text-[11px] text-muted">{metric.label}</p>
            <p className="mt-1 font-[Petrona,serif] text-2xl font-medium tracking-tight text-ink">
              {formatMetricValue(metric.value, metric.unit)}
            </p>
            {typeof metric.changePct === 'number' && (
              <p
                className={`mt-1 text-[11px] font-medium ${
                  metric.changePct >= 0 ? 'text-[#1e7a45]' : 'text-[#c0392b]'
                }`}
              >
                {metric.changePct >= 0 ? '▲' : '▼'} {Math.abs(metric.changePct).toFixed(1)}%{' '}
                <span className="font-normal text-muted">vs período anterior</span>
              </p>
            )}
          </div>
        ))}
      </div>
      <MetaLine
        from={block.meta.from}
        to={block.meta.to}
        timezone={block.meta.timezone}
      />
    </section>
  )
}

function isNumericFormat(format: string | undefined): boolean {
  return format === 'ARS' || format === 'number' || format === 'pct'
}

function DataTable({ block }: { block: TableBlock }) {
  return (
    <section className="rounded-xl border border-line bg-paper p-4">
      {block.title && <h4 className={blockHeading}>{block.title}</h4>}
      {block.rows.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted">Sin resultados</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-surface-3 text-[11px] text-muted">
                {block.columns.map((column) => (
                  <th
                    key={column.key}
                    className={`px-3 py-2 font-medium ${
                      isNumericFormat(column.format) ? 'text-right' : 'text-left'
                    }`}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  className="border-b border-surface-3/60 last:border-0"
                >
                  {block.columns.map((column) => (
                    <td
                      key={column.key}
                      className={`px-3 py-2 text-muted ${
                        isNumericFormat(column.format) ? 'text-right tabular-nums' : ''
                      }`}
                    >
                      {formatChatCell(row[column.key], column.format)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {block.truncated && (
        <p className="mt-2 text-[11px] text-muted">
          Resultado truncado. Pedí un rango más corto o filtrá para ver más.
        </p>
      )}
      <MetaLine
        from={block.meta?.from}
        to={block.meta?.to}
        timezone={block.meta?.timezone}
      />
    </section>
  )
}

function TimeSeries({ block }: { block: TimeSeriesBlock }) {
  const formatValue =
    block.yAxis.unit === 'ARS'
      ? formatMoney
      : block.yAxis.unit === 'pct'
        ? (value: number) => formatPct(value)
        : formatCount

  return (
    <section className="rounded-xl border border-line bg-paper p-4">
      <h4 className={blockHeading}>{block.title}</h4>
      <div
        className={`grid gap-4 ${
          block.series.length > 1 ? 'lg:grid-cols-2' : ''
        }`}
      >
        {block.series.map((series, index) => (
          <div key={`${series.name}-${index}`}>
            {block.series.length > 1 && (
              <p className="mb-1 text-[11px] font-medium text-muted">{series.name}</p>
            )}
            <SeriesChart
              points={series.points.map((point) => ({
                label: point.x,
                value: point.y ?? 0,
              }))}
              color={SERIES_COLORS[index % SERIES_COLORS.length]}
              formatValue={formatValue}
              height={160}
            />
          </div>
        ))}
      </div>
      <MetaLine
        from={block.meta.from}
        to={block.meta.to}
        timezone={block.meta.timezone}
      />
    </section>
  )
}

function DemandHeatmap({ block }: { block: HeatmapBlock }) {
  const matrix = buildHeatmapMatrix(block.cells)

  return (
    <section className="rounded-xl border border-line bg-paper p-4">
      <h4 className={blockHeading}>{block.title}</h4>
      <Heatmap matrix={matrix} busiestSlot={block.busiestSlot} />
      <MetaLine
        from={block.meta.from}
        to={block.meta.to}
        timezone={block.meta.timezone}
      />
    </section>
  )
}
