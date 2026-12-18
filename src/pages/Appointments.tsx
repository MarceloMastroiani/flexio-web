import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useData } from '../lib/useData'
import { useAuth } from '../lib/auth'
import { useToast } from '../components/ui/Toast'
import type {
  Appointment,
  AppointmentStatus,
  AvailableSlot,
  Customer,
  Employee,
  ExtendableAppointment,
  PagedAppointments,
  Service,
} from '../types'
import { Button } from '../components/ui/Button'
import { TrashButton } from '../components/ui/TrashButton'
import { Field, Input, Select } from '../components/ui/Input'
import { WhatsAppButton } from '../components/ui/WhatsAppButton'
import { ConfirmDialog, EmptyState, PageHeader, Spinner } from '../components/ui/Feedback'
import { Modal } from '../components/ui/Modal'
import { formatDateLong, formatDateShort, formatMoney, formatTime, todayISO, STATUS_LABEL } from '../lib/format'
import {
  MAX_APPOINTMENT_SLOTS,
  isExtendableStatus,
  nextStatusOptions,
} from '../lib/appointments'

const STATUS_WASH: Record<AppointmentStatus, string> = {
  PENDING: 'border-[#e2cf9a] bg-[linear-gradient(50deg,#f4e7c8_0%,#fbfcfb_46%)]',
  CONFIRMED: 'border-[#b7d4cd] bg-[linear-gradient(50deg,#d7ebe4_0%,#fbfcfb_46%)]',
  COMPLETED: 'border-[#9dceb0] bg-[linear-gradient(50deg,#c5e4d2_0%,#fbfcfb_46%)]',
  CANCELLED: 'border-[#e2b2aa] bg-[linear-gradient(50deg,#f6d2cb_0%,#fbfcfb_46%)]',
}

const STATUS_RULE: Record<AppointmentStatus | 'ALL', string> = {
  ALL: 'border-b-line',
  PENDING: 'border-b-[#c4a056]',
  CONFIRMED: 'border-b-[#3d8f7a]',
  COMPLETED: 'border-b-[#1e7a45]',
  CANCELLED: 'border-b-[#c0392b]',
}

const STATUS_OPTION: Record<AppointmentStatus, string> = {
  PENDING: 'bg-[#f4e7c8] text-[#6b4e12]',
  CONFIRMED: 'bg-[#e7f2ef] text-[#123f3a]',
  COMPLETED: 'bg-[#e5f2ea] text-[#1e4d32]',
  CANCELLED: 'bg-[#f8e8e4] text-[#6e2424]',
}

type BoardView = 'list' | 'grid'

function readBoardView(): BoardView {
  try {
    return localStorage.getItem('flexio.turnos.view') === 'grid' ? 'grid' : 'list'
  } catch {
    return 'list'
  }
}

const STATUS_FILTERS: { value: AppointmentStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Todos' },
  { value: 'PENDING', label: 'Pendientes' },
  { value: 'CONFIRMED', label: 'Confirmados' },
  { value: 'COMPLETED', label: 'Completados' },
  { value: 'CANCELLED', label: 'Cancelados' },
]

export default function Appointments() {
  const { toast } = useToast()
  const { isAdmin } = useAuth()
  const [params, setParams] = useSearchParams()
  const [createOpen, setCreateOpen] = useState(false)

  useEffect(() => {
    if (!isAdmin || params.get('nuevo') !== '1') return
    setCreateOpen(true)
    const next = new URLSearchParams(params)
    next.delete('nuevo')
    setParams(next, { replace: true })
  }, [isAdmin, params, setParams])
  const [deleteTarget, setDeleteTarget] = useState<Appointment | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [assignTarget, setAssignTarget] = useState<Appointment | null>(null)
  const [extendTarget, setExtendTarget] = useState<Appointment | null>(null)

  // Filtros
  const [showAll, setShowAll] = useState(false)
  const [dateFilter, setDateFilter] = useState(todayISO())
  const [status, setStatus] = useState<AppointmentStatus | 'ALL'>('ALL')
  const [employeeId, setEmployeeId] = useState('')
  const [serviceFilter, setServiceFilter] = useState('')
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [view, setView] = useState<BoardView>(readBoardView)

  function chooseView(next: BoardView) {
    setView(next)
    try {
      localStorage.setItem('flexio.turnos.view', next)
    } catch {
      /* la vista sigue valiendo para esta sesión */
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(q.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [q])

  const employees = useData(() => api.get<Employee[]>('/employees'))
  const services = useData(() => api.get<Service[]>('/services', false))

  const query = useMemo(() => {
    const params = new URLSearchParams()
    if (!showAll && dateFilter) {
      params.set('from', dateFilter)
      params.set('to', dateFilter)
    }
    if (status !== 'ALL') params.set('status', status)
    if (employeeId) params.set('employeeId', employeeId)
    if (serviceFilter === 'none') params.set('withoutService', 'true')
    else if (serviceFilter) params.set('serviceId', serviceFilter)
    if (debouncedQ) params.set('q', debouncedQ)
    params.set('page', String(page))
    params.set('pageSize', String(pageSize))
    params.set('order', showAll ? 'desc' : 'asc')
    return params.toString()
  }, [showAll, dateFilter, status, employeeId, serviceFilter, debouncedQ, page, pageSize])

  const appointments = useData(
    () => api.get<PagedAppointments>(`/appointments?${query}`),
    [query],
  )

  const items = appointments.data?.items ?? []
  const total = appointments.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  async function removeAppointment() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.del(`/appointments/${deleteTarget.id}`)
      toast('Turno eliminado')
      setDeleteTarget(null)
      appointments.reload()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Error al eliminar', 'error')
    } finally {
      setDeleting(false)
    }
  }

  async function updateStatus(a: Appointment, status: AppointmentStatus) {
    if (status === a.status) return
    try {
      await api.patch(`/appointments/${a.id}`, { status })
      toast(`Turno marcado como ${STATUS_LABEL[status].toLowerCase()}`)
      appointments.reload()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Error al actualizar', 'error')
    }
  }

  return (
    <div>
      <PageHeader
        title="Turnos"
        subtitle="Administrá los turnos de la peluquería"
        actions={isAdmin ? <Button onClick={() => setCreateOpen(true)}>+ Nuevo turno</Button> : undefined}
      />

      <section className="mb-5 rounded-2xl border border-line bg-paper p-4">
        <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
          <div>
            <p className="mb-2 text-xs font-medium text-muted">Estado</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Estado">
              {STATUS_FILTERS.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => {
                    setStatus(s.value)
                    setPage(1)
                  }}
                  className={`h-8 rounded-lg border-b-1 px-3 text-xs font-semibold transition-colors ${STATUS_RULE[s.value]} ${
                    status === s.value ? 'bg-field text-sheet' : 'bg-surface-2 text-ink hover:bg-[#dce7e3]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-muted">Día</p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowAll(false)
                  setDateFilter(todayISO())
                  setPage(1)
                }}
                className={`h-10 shrink-0 rounded-xl px-3 text-xs font-semibold transition-colors ${
                  !showAll && dateFilter === todayISO() ? 'bg-field text-sheet' : 'bg-surface-2 text-ink hover:bg-[#dce7e3]'
                }`}
              >
                Hoy
              </button>
              <div className="w-40 shrink-0">
                <Input
                  type="date"
                  aria-label="Fecha"
                  value={showAll ? '' : dateFilter}
                  disabled={showAll}
                  onChange={(e) => {
                    setDateFilter(e.target.value)
                    setShowAll(false)
                    setPage(1)
                  }}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAll(true)
                  setPage(1)
                }}
                className={`h-10 shrink-0 rounded-xl px-3 text-xs font-semibold transition-colors ${
                  showAll ? 'bg-field text-sheet' : 'bg-surface-2 text-ink hover:bg-[#dce7e3]'
                }`}
              >
                Todos los días
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
          {isAdmin && (
            <Field label="Empleado" className="min-w-40 flex-1">
              <Select
                value={employeeId}
                onChange={(e) => {
                  setEmployeeId(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">Todos</option>
                {(employees.data ?? []).map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="Servicio" className="min-w-40 flex-1">
            <Select
              value={serviceFilter}
              onChange={(e) => {
                setServiceFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">Todos</option>
              <option value="none">Sin servicio</option>
              {(services.data ?? []).map((svc) => (
                <option key={svc.id} value={svc.id}>
                  {svc.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Cliente" className="min-w-48 flex-1">
            <Input
              placeholder="Nombre o teléfono"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </Field>
          <div className="flex min-w-36 flex-1 items-end">
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => {
                setStatus('ALL')
                setEmployeeId('')
                setServiceFilter('')
                setQ('')
                setShowAll(false)
                setDateFilter(todayISO())
                setPage(1)
                setPageSize(20)
              }}
            >
              Limpiar filtros
            </Button>
          </div>
        </div>
      </section>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>
          {total} turno{total === 1 ? '' : 's'}
          {showAll ? ' (todos los días)' : ` del ${dateFilter}`}
          {appointments.loading && ' · Actualizando…'}
        </span>
        <div className="flex items-center gap-1 rounded-xl border border-line bg-paper p-1" role="group" aria-label="Vista de turnos">
          <button
            type="button"
            aria-pressed={view === 'list'}
            onClick={() => chooseView('list')}
            className={`h-8 rounded-lg px-3 text-xs font-semibold ${view === 'list' ? 'bg-field text-sheet' : 'text-ink hover:bg-surface-2'}`}
          >
            Lista
          </button>
          <button
            type="button"
            aria-pressed={view === 'grid'}
            onClick={() => chooseView('grid')}
            className={`h-8 rounded-lg px-3 text-xs font-semibold ${view === 'grid' ? 'bg-field text-sheet' : 'text-ink hover:bg-surface-2'}`}
          >
            Tarjetas
          </button>
        </div>
      </div>

      {appointments.loading && !appointments.data ? (
        <Spinner label="Cargando turnos…" />
      ) : appointments.error ? (
        <EmptyState title="No se pudieron cargar los turnos" subtitle={appointments.error} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="📅"
          title={showAll ? 'No hay turnos con estos filtros' : 'No hay turnos hoy'}
          subtitle={showAll ? 'Probá cambiar los filtros.' : 'Mirá los turnos de todos los días.'}
          action={
            !showAll ? (
              <Button
                size="sm"
                onClick={() => {
                  setShowAll(true)
                  setPage(1)
                }}
              >
                Ver todos los días
              </Button>
            ) : isAdmin ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                + Nuevo turno
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className={view === 'grid' ? 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,16.5rem),18rem))] justify-start gap-3' : 'space-y-3'}>
            {items.map((a) => (
              <AppointmentCard
                key={a.id}
                appointment={a}
                layout={view}
                isAdmin={isAdmin}
                onAssign={() => setAssignTarget(a)}
                onExtend={() => setExtendTarget(a)}
                onDelete={() => setDeleteTarget(a)}
                onStatus={(status) => void updateStatus(a, status)}
              />
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <div className="flex items-center gap-2">
              <span>Por página</span>
              <Select
                value={String(pageSize)}
                onChange={(e) => {
                  setPageSize(Number(e.target.value))
                  setPage(1)
                }}
                className="h-8 w-20 text-xs"
              >
                <option value="20">20</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <span>
                Página {page} de {totalPages}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Anterior
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Siguiente
              </Button>
            </div>
          </div>
        </>
      )}

      {createOpen && (
        <CreateAppointmentModal
          onClose={() => setCreateOpen(false)}
          onCreated={() => { setCreateOpen(false); appointments.reload() }}
        />
      )}
      {assignTarget && (
        <AssignServiceModal
          appointment={assignTarget}
          onClose={() => setAssignTarget(null)}
          onSaved={() => { setAssignTarget(null); appointments.reload() }}
        />
      )}
      {extendTarget && (
        <ExtendModal
          appointment={extendTarget}
          onClose={() => setExtendTarget(null)}
          onSaved={() => { setExtendTarget(null); appointments.reload() }}
        />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={removeAppointment}
        loading={deleting}
        title="Eliminar turno"
        message={`¿Eliminar el turno de ${deleteTarget?.customer.name}? Esta acción no se puede deshacer.`}
      />
    </div>
  )
}

function AppointmentCard({
  appointment: a,
  layout,
  isAdmin,
  onAssign,
  onExtend,
  onDelete,
  onStatus,
}: {
  appointment: Appointment
  layout: BoardView
  isAdmin: boolean
  onAssign: () => void
  onExtend: () => void
  onDelete: () => void
  onStatus: (status: AppointmentStatus) => void
}) {
  const square = layout === 'grid'
  const message = `Hola ${a.customer.name}, te escribo de la peluquería por tu turno del ${formatDateLong(a.startsAt)} a las ${formatTime(a.startsAt)}.`

  return (
    <article className={`relative flex flex-col overflow-hidden rounded-2xl border ${STATUS_WASH[a.status]} ${square ? 'aspect-square' : ''}`}>
      {isAdmin && (
        <TrashButton className="absolute top-3 right-3 z-10" label={`Eliminar turno de ${a.customer.name}`} onClick={onDelete} />
      )}
      <div className={square
        ? `min-h-0 flex-1 py-4 pl-4 ${isAdmin ? 'pr-14' : 'pr-4'}`
        : `grid gap-3 py-3.5 pl-4 sm:grid-cols-[5.5rem_minmax(0,1fr)] ${isAdmin ? 'pr-14' : 'pr-4'}`}
      >
        <div>
          <p className={`font-semibold tabular-nums leading-none tracking-tight text-ink ${square ? 'text-2xl' : 'text-lg'}`}>{formatTime(a.startsAt)}</p>
          <p className="mt-1.5 text-[11px] text-muted">{formatDateShort(a.startsAt)}</p>
          <p className="text-[11px] text-muted">{durationLabel(a)}</p>
        </div>
        <div className={`min-w-0 ${square ? 'mt-3' : ''}`}>
          <p className="truncate text-base font-semibold text-ink">{a.customer.name}</p>
          <p className="mt-1 truncate text-sm text-muted">
            {a.employee.name}
            <span className="text-line"> · </span>
            {a.service ? a.service.name : 'Sin servicio'}
          </p>
          {a.notes && <p className={`mt-1 text-sm text-ink ${square ? 'line-clamp-2' : ''}`}>{a.notes}</p>}
        </div>
      </div>
      <div className={`mt-auto flex flex-wrap items-center gap-2 border-t border-line bg-paper px-3 py-2.5 ${square ? '' : 'px-4'}`}>
        <WhatsAppButton phone={a.customer.phone} message={message} compact={square} quiet />
        <Button
          type="button"
          size="sm"
          variant="plain"
          onClick={onAssign}
          disabled={a.status === 'CANCELLED'}
          title={a.status === 'CANCELLED' ? 'No se puede asignar servicio a un turno cancelado' : 'Asignar servicio'}
        >
          Servicio
        </Button>
        <Button
          type="button"
          size="sm"
          variant="plain"
          onClick={onExtend}
          disabled={!isExtendableStatus(a.status)}
          title={isExtendableStatus(a.status) ? 'Extender turno' : 'Solo los turnos pendientes o confirmados se pueden extender'}
        >
          Extender
        </Button>
        {a.status === 'CANCELLED' ? (
          <span className="inline-flex h-8 items-center gap-1.5 px-1 text-xs font-semibold text-ink">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#c0392b]" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            </svg>
            Cancelado
          </span>
        ) : a.status === 'COMPLETED' ? (
          <span className="inline-flex h-8 items-center gap-1.5 px-1 text-xs font-semibold text-ink">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#1e7a45]" aria-hidden="true">
              <path d="M5 12.5l4.2 4.2L19 7.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Completado
          </span>
        ) : (
          <Select
            aria-label={`Cambiar estado de ${a.customer.name}`}
            value={a.status}
            onChange={(e) => onStatus(e.target.value as AppointmentStatus)}
            className="h-8 w-36 text-xs"
          >
            {nextStatusOptions(a.status).map((s) => (
              <option key={s} value={s} className={STATUS_OPTION[s]}>{STATUS_LABEL[s]}</option>
            ))}
          </Select>
        )}
      </div>
    </article>
  )
}

function durationLabel(a: Appointment): string {
  const minutes = Math.round((new Date(a.endsAt).getTime() - new Date(a.startsAt).getTime()) / 60000)
  return `${minutes} min`
}

function CreateAppointmentModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { toast } = useToast()
  const { isAdmin } = useAuth()
  const customers = useData(() => api.get<Customer[]>('/customers'))
  const employees = useData(() => api.get<Employee[]>('/employees'))

  const [customerId, setCustomerId] = useState('')
  const [employeeId, setEmployeeId] = useState('')
  const [date, setDate] = useState(todayISO())
  const [slotsCount, setSlotsCount] = useState('1')
  const [notes, setNotes] = useState('')
  const [slots, setSlots] = useState<AvailableSlot[] | null>(null)
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const forbidden = customers.error || employees.error
  const selectedEmployee = employees.data?.find((e) => e.id === employeeId)
  const slotMinutes = selectedEmployee?.slotMinutes ?? 30
  const durationMinutes = Math.max(1, Number(slotsCount)) * slotMinutes

  function pickEmployee(id: string) {
    setEmployeeId(id)
    setSlotsCount('1')
    setSlots(null)
    setSelectedSlot(null)
  }

  async function fetchSlots() {
    if (!customerId) return toast('Elegí el cliente', 'info')
    if (!employeeId) return toast('Elegí el empleado', 'info')
    setLoadingSlots(true)
    setSlots(null)
    setSelectedSlot(null)
    try {
      const res = await api.get<AvailableSlot[]>(
        `/appointments/available?employeeId=${employeeId}&date=${date}`,
        false,
      )
      setSlots(res)
      if (res.length === 0) toast('No hay horarios disponibles para esta fecha', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Error al consultar disponibilidad', 'error')
    } finally {
      setLoadingSlots(false)
    }
  }

  async function submit() {
    if (selectedSlot === null || !slots) return toast('Elegí un horario', 'info')
    setSubmitting(true)
    try {
      await api.post('/appointments', {
        customerId,
        employeeId,
        startsAt: slots[selectedSlot].start,
        durationMinutes,
        notes: notes.trim() || undefined,
      })
      toast('Turno creado')
      onCreated()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Error al crear el turno', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const formReady = Boolean(customerId && employeeId)

  return (
    <Modal
      open
      onClose={onClose}
      title="Nuevo turno"
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={submit} disabled={!formReady || selectedSlot === null || submitting} loading={submitting}>
            Guardar turno
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Cliente" required>
          <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)} disabled={!isAdmin || Boolean(forbidden)}>
            <option value="">Seleccionar cliente…</option>
            {(customers.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Empleado" required>
          <Select value={employeeId} onChange={(e) => pickEmployee(e.target.value)} disabled={!isAdmin || Boolean(forbidden)}>
            <option value="">Seleccionar empleado…</option>
            {(employees.data ?? []).map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </Select>
        </Field>
      </div>

      {forbidden && (
        <div className="mt-3 rounded-xl border border-[#e2cf9a] bg-[#f4e7c8] px-3 py-2 text-xs text-[#6b4e12]">
          Necesitás permisos de administrador para elegir cliente/empleado.
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <Field label="Fecha" required>
          <Input type="date" value={date} min={todayISO()} onChange={(e) => { setDate(e.target.value); setSlots(null); setSelectedSlot(null) }} />
        </Field>
        <Field
          label="Duración"
          required
          hint={selectedEmployee ? `Bloques de ${slotMinutes} min · hasta ${MAX_APPOINTMENT_SLOTS} slots` : 'Elegí un empleado para calcular la duración'}
        >
          <Select
            value={slotsCount}
            onChange={(e) => setSlotsCount(e.target.value)}
            disabled={!selectedEmployee}
            className="w-44"
          >
            {Array.from({ length: MAX_APPOINTMENT_SLOTS }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} slot{n > 1 ? 's' : ''} · {n * slotMinutes} min
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Notas">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" />
        </Field>
        <Button variant="outline" onClick={fetchSlots} disabled={!formReady || loadingSlots} loading={loadingSlots}>
          Ver disponibilidad
        </Button>
      </div>

      {slots && slots.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-medium text-muted">Horarios disponibles:</p>
          <div className="grid max-h-48 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
            {slots.map((s, i) => (
              <button
                key={s.start}
                type="button"
                onClick={() => setSelectedSlot(i)}
                className={`rounded-lg border px-2 py-2 text-center text-xs font-medium transition-colors ${
                  selectedSlot === i ? 'border-brand-500 bg-brand-600 text-sheet' : 'border-line bg-surface-2 text-ink hover:bg-[#dce7e3]'
                }`}
              >
                {formatTime(s.start)}
              </button>
            ))}
          </div>
          {selectedSlot !== null && slots[selectedSlot] && (
            <p className="mt-2 text-xs text-muted">
              Turno de {formatTime(slots[selectedSlot].start)} a{' '}
              {formatTime(
                new Date(
                  new Date(slots[selectedSlot].start).getTime() + durationMinutes * 60_000,
                ).toISOString(),
              )}{' '}
              ({durationMinutes} min)
            </p>
          )}
        </div>
      )}
    </Modal>
  )
}

function AssignServiceModal({ appointment, onClose, onSaved }: { appointment: Appointment; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast()
  const services = useData(() => api.get<Service[]>('/services', false))
  const [serviceId, setServiceId] = useState(appointment.serviceId ?? '')
  const [saving, setSaving] = useState(false)

  const loadedServices = services.data ?? []
  const currentServiceInactive =
    Boolean(appointment.serviceId) &&
    services.data !== null &&
    !loadedServices.some((s) => s.id === appointment.serviceId)

  async function save() {
    if (
      serviceId &&
      serviceId === appointment.serviceId &&
      services.data !== null &&
      !loadedServices.some((s) => s.id === serviceId)
    ) {
      return toast('El servicio actual está inactivo. Elegí uno activo o quitá el servicio.', 'info')
    }
    setSaving(true)
    try {
      await api.patch(`/appointments/${appointment.id}`, { serviceId: serviceId || null })
      toast(serviceId ? 'Servicio asignado' : 'Servicio quitado')
      onSaved()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Error al asignar el servicio', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Asignar servicio"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={save} loading={saving}>Guardar</Button>
        </>
      }
    >
      <p className="mb-3 text-xs text-muted">
        Turno de {appointment.customer.name} · {formatTime(appointment.startsAt)}
      </p>
      <Field
        label="Servicio"
        hint={
          currentServiceInactive
            ? 'El servicio actual está inactivo. Elegí uno activo o quitá el servicio.'
            : 'Se usa para métricas e información. Podés dejarlo sin asignar.'
        }
      >
        <Select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
          <option value="">Sin servicio</option>
          {currentServiceInactive && appointment.service && (
            <option value={appointment.serviceId ?? ''}>
              {appointment.service.name} (inactivo)
            </option>
          )}
          {loadedServices.map((s) => (
            <option key={s.id} value={s.id}>{s.name} · {formatMoney(s.price)}</option>
          ))}
        </Select>
      </Field>
    </Modal>
  )
}

function ExtendModal({ appointment, onClose, onSaved }: { appointment: Appointment; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast()
  const [slotsToAdd, setSlotsToAdd] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)

  const extendable = useData<ExtendableAppointment>(
    () => api.get<ExtendableAppointment>(`/appointments/${appointment.id}/extendable`),
    [appointment.id],
  )

  const availableSlots = extendable.data?.nextSlots ?? []

  async function save() {
    if (slotsToAdd === null) return
    setSaving(true)
    try {
      await api.patch(`/appointments/${appointment.id}/extend`, { slots: slotsToAdd })
      const targetEnd = availableSlots[slotsToAdd - 1]?.end
      toast(targetEnd ? `Turno extendido hasta ${formatTime(targetEnd)}` : 'Turno extendido')
      onSaved()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'No se pudo extender el turno', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Extender turno"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={save} disabled={slotsToAdd === null || saving} loading={saving}>Extender</Button>
        </>
      }
    >
      <p className="mb-3 text-xs text-muted">
        Turno de {appointment.customer.name}: {formatTime(appointment.startsAt)} a {formatTime(appointment.endsAt)} ({durationLabel(appointment)}).
        {isExtendableStatus(appointment.status)
          ? ' Elegí cuántos slots agregar.'
          : ' Solo los turnos pendientes o confirmados se pueden extender.'}
      </p>
      {extendable.loading ? (
        <Spinner label="Buscando bloques libres…" />
      ) : extendable.error ? (
        <EmptyState icon="⚠️" title="No se pudo consultar" subtitle={extendable.error} />
      ) : !isExtendableStatus(appointment.status) ? (
        <EmptyState
          icon="🔒"
          title="No se puede extender"
          subtitle="Solo los turnos pendientes o confirmados se pueden extender."
        />
      ) : availableSlots.length === 0 ? (
        <EmptyState
          icon="🔒"
          title={extendable.data?.maxExtraSlots === 0 ? 'Máximo de extensión alcanzado' : 'No hay bloques libres'}
          subtitle={
            extendable.data?.maxExtraSlots === 0
              ? 'El turno ya alcanzó el máximo de slots extra permitido.'
              : 'Los bloques siguientes están ocupados o fuera del horario laboral.'
          }
        />
      ) : (
        <>
          {extendable.data && extendable.data.maxExtraSlots > 0 && (
            <p className="mb-2 text-[11px] text-muted">
              Podés agregar hasta {extendable.data.maxExtraSlots} slot
              {extendable.data.maxExtraSlots === 1 ? '' : 's'} más.
            </p>
          )}
          <div className="space-y-2">
            {availableSlots.map((slot, i) => {
              const n = i + 1
              return (
                <button
                  key={slot.start}
                  type="button"
                  onClick={() => setSlotsToAdd(n)}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    slotsToAdd === n
                      ? 'border-brand-500 bg-brand-600 text-sheet'
                      : 'border-line bg-surface-2 text-ink hover:bg-[#dce7e3]'
                  }`}
                >
                  <span>
                    +{n} slot{n > 1 ? 's' : ''}
                  </span>
                  <span>hasta {formatTime(slot.end)}</span>
                </button>
              )
            })}
          </div>
        </>
      )}
    </Modal>
  )
}
