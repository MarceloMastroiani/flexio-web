import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useData } from '../lib/useData'
import { useAuth } from '../lib/auth'
import { useFeatures } from '../lib/features'
import type { Appointment, AppointmentStatus, CashCloseSummary, PagedAppointments, PaymentMethod } from '../types'
import { formatMoney, formatTime, greeting, todayISO, formatDateLong, STATUS_LABEL, METHOD_LABEL } from '../lib/format'
import { Badge, statusTone } from '../components/ui/Badge'

const METHODS: PaymentMethod[] = ['CASH', 'TRANSFER', 'CARD', 'MERCADOPAGO']

const linkBtn =
  'inline-flex h-10 cursor-pointer items-center justify-center rounded-xl px-4 text-sm font-semibold no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-field/40'

function isOpen(status: AppointmentStatus) {
  return status === 'PENDING' || status === 'CONFIRMED'
}

export default function Dashboard() {
  const { user, isAdmin } = useAuth()
  const { hasFeature } = useFeatures()
  const today = todayISO()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  const appointments = useData(() =>
    api.get<PagedAppointments>(`/appointments?from=${today}&to=${today}&pageSize=100&order=asc`),
  )
  const todaySummary = useData<CashCloseSummary | null>(
    () => (isAdmin ? api.get<CashCloseSummary>(`/cash/payments/cash-close?date=${today}`) : Promise.resolve(null)),
    [isAdmin, today],
  )

  const items = useMemo(() => appointments.data?.items ?? [], [appointments.data])
  const waiting = useMemo(() => items.filter((a) => isOpen(a.status)), [items])
  const closed = useMemo(() => items.filter((a) => !isOpen(a.status)), [items])
  const pending = waiting.filter((a) => a.status === 'PENDING').length
  const next = waiting.find((a) => new Date(a.endsAt).getTime() > now) ?? null
  const inProgress = next ? new Date(next.startsAt).getTime() <= now : false

  const byEmployee = useMemo(() => {
    const map = new Map<string, { name: string; open: number; total: number }>()
    for (const a of items) {
      const row = map.get(a.employeeId) ?? { name: a.employee.name, open: 0, total: 0 }
      row.total += 1
      if (isOpen(a.status)) row.open += 1
      map.set(a.employeeId, row)
    }
    return [...map.values()].sort((a, b) => b.open - a.open || a.name.localeCompare(b.name, 'es'))
  }, [items])

  const name = user?.email?.split('@')[0] ?? ''
  const loading = appointments.loading || (isAdmin && todaySummary.loading)
  const cash = todaySummary.data

  const dayLine = appointments.error
    ? null
    : items.length === 0
      ? 'Hoy no hay turnos cargados.'
      : [
          waiting.length === 0
            ? 'No quedan turnos por atender'
            : `${waiting.length} ${waiting.length === 1 ? 'turno' : 'turnos'} por atender`,
          pending > 0 ? `${pending} sin confirmar` : null,
          isAdmin && cash ? `${formatMoney(cash.total)} cobrados` : null,
        ]
          .filter(Boolean)
          .join(' · ')

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 text-ink">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="m-0 text-[clamp(2rem,4vw,2.75rem)] font-medium leading-[1.1]">
            {name ? `${greeting()}, ${name}` : greeting()}
          </h1>
          <p className="mt-2 text-base text-muted">{formatDateLong(today)}</p>
          {!loading && dayLine && <p className="mt-3 max-w-[68ch] text-[0.95rem] text-ink">{dayLine}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {isAdmin && hasFeature('ai_chat') && (
            <Link to="/admin/asistente" className={`${linkBtn} border border-line bg-paper text-ink hover:bg-surface-2`}>
              Asistente IA
            </Link>
          )}
          {isAdmin && (
            <Link to="/admin/turnos?nuevo=1" className={`${linkBtn} bg-field text-sheet hover:bg-brand-500`}>
              Nuevo turno
            </Link>
          )}
          <Link to="/admin/turnos" className={`${linkBtn} border border-line bg-paper text-ink hover:bg-surface-2`}>
            Ver agenda
          </Link>
        </div>
      </header>

      {loading ? (
        <div className="grid gap-3" aria-busy="true" aria-label="Cargando el día">
          <span className="block h-24 animate-pulse rounded-xl bg-surface-2 motion-reduce:animate-none" />
          <span className="block h-64 animate-pulse rounded-xl bg-surface-2 motion-reduce:animate-none" />
        </div>
      ) : appointments.error ? (
        <div className="rounded-xl border border-[#e2b2aa] bg-[#f8e8e4] px-5 py-4 text-[#6e2424]" role="alert">
          <p className="m-0 font-semibold">{appointments.error}</p>
          <button
            type="button"
            className="mt-3 inline-flex h-10 cursor-pointer items-center rounded-xl bg-[#6e2424] px-4 text-sm font-semibold text-sheet focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e2424]/40"
            onClick={appointments.reload}
          >
            Reintentar
          </button>
        </div>
      ) : (
        <>
          {next && (
            <section
              className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-line bg-[#e7f2ef] px-5 py-4"
              aria-label={inProgress ? 'Turno en curso' : 'Siguiente turno'}
            >
              <time
                className="font-[Petrona,serif] text-3xl font-medium tabular-nums tracking-tight"
                dateTime={next.startsAt}
              >
                {formatTime(next.startsAt)}
                <span className="ml-2 align-middle font-sans text-sm font-semibold text-field">
                  {inProgress ? 'en curso' : 'siguiente'}
                </span>
              </time>
              <div className="min-w-0 flex-1">
                <p className="m-0 truncate text-lg font-semibold">{next.customer.name}</p>
                <p className="m-0 mt-0.5 truncate text-sm text-muted">
                  {next.employee.name} · {next.service?.name ?? 'Sin servicio'}
                  <span className="text-muted"> · hasta {formatTime(next.endsAt)}</span>
                </p>
              </div>
              <Badge tone={statusTone[next.status]}>{STATUS_LABEL[next.status]}</Badge>
            </section>
          )}

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(17rem,0.8fr)]">
            <section className="overflow-hidden rounded-xl border border-line bg-paper" aria-label="Turnos de hoy">
              <div className="flex items-baseline justify-between gap-3 px-5 py-4">
                <h2 className="m-0 text-xl font-medium">Agenda de hoy</h2>
                <span className="text-sm tabular-nums text-muted">
                  {items.length} {items.length === 1 ? 'turno' : 'turnos'}
                </span>
              </div>

              {items.length === 0 ? (
                <div className="border-t border-line px-5 py-8">
                  <h3 className="m-0 text-base font-semibold">Sin turnos para hoy</h3>
                  <p className="mt-1 max-w-[42ch] text-sm text-muted">
                    Cuando se registren turnos para esta fecha, aparecen acá en orden.
                  </p>
                  <Link to="/admin/turnos" className={`${linkBtn} mt-4 bg-field text-sheet hover:bg-brand-500`}>
                    Ir a turnos
                  </Link>
                </div>
              ) : (
                <>
                  <AgendaGroup title="Por atender" items={waiting} empty="No queda nadie en espera." highlightId={next?.id} />
                  {closed.length > 0 && <AgendaGroup title="Cerrados" items={closed} />}
                </>
              )}
            </section>

            <aside className="overflow-hidden rounded-xl border border-line bg-paper" aria-label="Resumen del día">
              <div className="px-5 py-4">
                <h2 className="m-0 text-xl font-medium">El local</h2>
              </div>
              <dl className="m-0 border-t border-line">
                <Slip label="Por atender" value={String(waiting.length)} />
                <Slip label="Sin confirmar" value={String(pending)} />
                <Slip label="Confirmados" value={String(waiting.length - pending)} />
                <Slip label="Completados" value={String(items.filter((a) => a.status === 'COMPLETED').length)} />
                <Slip label="Cancelados" value={String(items.filter((a) => a.status === 'CANCELLED').length)} />
              </dl>

              {byEmployee.length > 0 && (
                <div className="border-t border-line px-5 py-4">
                  <h3 className="m-0 text-sm font-semibold">Por profesional</h3>
                  <ul className="m-0 mt-3 list-none p-0">
                    {byEmployee.map((row) => (
                      <li key={row.name} className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
                        <span className="truncate">{row.name}</span>
                        <span className="shrink-0 tabular-nums text-muted">
                          {row.open} por atender
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {isAdmin && (
                <div className="border-t border-line px-5 py-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="m-0 text-sm font-semibold">Caja de hoy</h3>
                    <Link to="/admin/caja" className="text-sm font-semibold text-field no-underline hover:underline">
                      Abrir caja
                    </Link>
                  </div>
                  {todaySummary.error ? (
                    <div className="mt-3" role="alert">
                      <p className="m-0 text-sm text-[#6e2424]">{todaySummary.error}</p>
                      <button
                        type="button"
                        className="mt-2 cursor-pointer border-0 bg-transparent p-0 text-sm font-semibold text-field underline"
                        onClick={todaySummary.reload}
                      >
                        Reintentar
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="m-0 mt-3 font-[Petrona,serif] text-2xl font-medium tabular-nums tracking-tight">
                        {formatMoney(cash?.total ?? 0)}
                      </p>
                      <p className="m-0 mt-1 text-sm text-muted">
                        {cash?.paymentsCount ?? 0} {(cash?.paymentsCount ?? 0) === 1 ? 'cobro' : 'cobros'}
                        {cash?.topService ? ` · más pedido: ${cash.topService.name}` : ''}
                      </p>
                      {cash && METHODS.some((m) => (cash.byMethod?.[m] ?? 0) > 0) && (
                        <ul className="m-0 mt-3 list-none p-0">
                          {METHODS.filter((m) => (cash.byMethod?.[m] ?? 0) > 0).map((m) => (
                            <li key={m} className="flex items-baseline justify-between gap-3 py-1 text-sm">
                              <span>{METHOD_LABEL[m]}</span>
                              <span className="tabular-nums">{formatMoney(cash.byMethod[m])}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  )
}

function Slip({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line px-5 py-2.5 last:border-b-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="m-0 text-sm font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function AgendaGroup({
  title,
  items,
  empty,
  highlightId,
}: {
  title: string
  items: Appointment[]
  empty?: string
  highlightId?: string
}) {
  return (
    <div className="border-t border-line">
      <h3 className="m-0 px-5 pt-3 text-sm font-semibold text-muted">{title}</h3>
      {items.length === 0 ? (
        <p className="m-0 px-5 py-3 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="m-0 list-none divide-y divide-line p-0">
          {items.map((a) => (
            <li key={a.id}>
              <article
                className={`grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-5 py-3 sm:grid-cols-[4.75rem_minmax(0,1fr)_auto] ${
                  a.id === highlightId ? 'bg-[#e7f2ef]' : ''
                }`}
              >
                <time
                  className={`font-[Petrona,serif] text-lg font-medium tabular-nums ${
                    a.status === 'CANCELLED' ? 'text-muted' : ''
                  }`}
                  dateTime={a.startsAt}
                >
                  {formatTime(a.startsAt)}
                </time>
                <div className="min-w-0">
                  <p className={`m-0 truncate font-semibold ${a.status === 'CANCELLED' ? 'text-muted line-through' : ''}`}>
                    {a.customer.name}
                  </p>
                  <p className="m-0 mt-0.5 truncate text-sm text-muted">
                    {a.employee.name} · {a.service?.name ?? 'Sin servicio'}
                  </p>
                </div>
                <div className="col-start-2 sm:col-start-auto sm:justify-self-end">
                  <Badge tone={statusTone[a.status]}>{STATUS_LABEL[a.status]}</Badge>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
