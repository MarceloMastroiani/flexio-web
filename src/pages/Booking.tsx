import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { requestBookingVerification } from '../lib/publicBooking'
import { useData } from '../lib/useData'
import { useToast } from '../components/ui/Toast'
import type { AvailableSlot, Service } from '../types'
import { Button } from '../components/ui/Button'
import { Field, Input, Select, Textarea } from '../components/ui/Input'
import { Card } from '../components/ui/Feedback'
import { PublicShell } from '../components/layout/PublicShell'
import { Turnstile } from '../components/ui/Turnstile'
import { formatDateLong, formatMoney, formatTime, greeting, todayISO } from '../lib/format'

interface PublicEmployee {
  id: string
  name: string
}

interface PendingVerification {
  message: string
  email: string
  expiresAt: string
  startsAt: string
  time: string
  employee: string
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim() ?? ''

export default function Booking() {
  const { toast } = useToast()
  const employees = useData(() => api.get<PublicEmployee[]>('/public/employees', false))
  const services = useData(() => api.get<Service[]>('/services', false))

  const [employeeId, setEmployeeId] = useState('')
  const [date, setDate] = useState(todayISO())
  const [slots, setSlots] = useState<AvailableSlot[] | null>(null)
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [notes, setNotes] = useState('')
  const [website, setWebsite] = useState('')
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [turnstileKey, setTurnstileKey] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [pending, setPending] = useState<PendingVerification | null>(null)

  async function fetchSlots() {
    if (!employeeId) return toast('Elegí el profesional', 'info')
    setLoadingSlots(true)
    setSlots(null)
    setSelectedSlot(null)
    try {
      const res = await api.get<AvailableSlot[]>(
        `/appointments/available?employeeId=${employeeId}&date=${date}`,
        false,
      )
      setSlots(res)
      if (res.length === 0) toast('No hay horarios libres para esa fecha', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Error al consultar horarios', 'error')
    } finally {
      setLoadingSlots(false)
    }
  }

  async function confirm() {
    if (selectedSlot === null || !slots || !slots[selectedSlot]) return
    if (!name.trim()) return toast('Ingresá tu nombre', 'info')
    if (!phone.trim()) return toast('Ingresá tu teléfono', 'info')
    if (!email.trim()) return toast('Ingresá tu email', 'info')
    if (!EMAIL_PATTERN.test(email.trim())) return toast('Ingresá un email válido', 'info')
    if (TURNSTILE_SITE_KEY && !captchaToken) {
      return toast('Completá la verificación para continuar', 'info')
    }

    setSubmitting(true)
    try {
      const slot = slots[selectedSlot]
      const res = await requestBookingVerification({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        employeeId,
        startsAt: slot.start,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(captchaToken ? { captchaToken } : {}),
        ...(website ? { website } : {}),
      })
      setPending({
        message: res.message,
        email: email.trim(),
        expiresAt: res.expiresAt,
        startsAt: slot.start,
        time: formatTime(slot.start),
        employee: employees.data?.find((e) => e.id === employeeId)?.name ?? '',
      })
    } catch (err) {
      setCaptchaToken(null)
      setTurnstileKey((key) => key + 1)
      toast(err instanceof Error ? err.message : 'No se pudo solicitar la reserva', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  function reset() {
    setPending(null)
    setEmployeeId('')
    setSlots(null)
    setSelectedSlot(null)
    setName('')
    setPhone('')
    setEmail('')
    setNotes('')
    setWebsite('')
    setCaptchaToken(null)
    setTurnstileKey((key) => key + 1)
  }

  if (pending) {
    return (
      <PublicShell>
        <Card className="mx-auto max-w-md p-8 text-center">
          <h2 className="text-lg font-medium text-ink">Revisá tu email</h2>
          <p className="mt-2 text-sm text-muted">{pending.message}</p>
          <p className="mt-3 text-sm text-muted">
            Te enviamos un enlace a <span className="font-semibold text-ink">{pending.email}</span> para
            confirmar tu turno del{' '}
            <span className="font-semibold text-ink">{formatDateLong(pending.startsAt)}</span> a las{' '}
            <span className="font-semibold text-brand-300">{pending.time}</span>
            {pending.employee && <> con {pending.employee}</>}.
          </p>
          <p className="mt-3 text-xs text-muted">
            El enlace vence a las {formatTime(pending.expiresAt)}. Si no lo encontrás, revisá la carpeta de
            spam. El turno no queda reservado hasta que confirmes desde el email.
          </p>
          <Button onClick={reset} variant="secondary" className="mt-6 w-full">
            Hacer otra reserva
          </Button>
          <Link
            to="/mi-turno"
            className="mt-3 block text-xs font-medium text-brand-300 hover:text-brand-200"
          >
            Gestionar mi turno
          </Link>
        </Card>
      </PublicShell>
    )
  }

  const selectedEmployee = employees.data?.find((e) => e.id === employeeId)
  const formReady = Boolean(employeeId)

  return (
    <PublicShell>
      <div className="mb-8 text-center">
        <h2 className="text-3xl font-medium text-ink">Reservá tu turno</h2>
        <p className="mt-1 text-sm text-muted">{greeting()}. Elegí el profesional y el horario.</p>
      </div>

      <Card className="mx-auto max-w-2xl p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Profesional" required>
            <Select value={employeeId} onChange={(e) => { setEmployeeId(e.target.value); setSlots(null); setSelectedSlot(null) }}>
              <option value="">Seleccionar…</option>
              {(employees.data ?? []).map((e) => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Fecha" required>
            <Input type="date" value={date} min={todayISO()} onChange={(e) => { setDate(e.target.value); setSlots(null); setSelectedSlot(null) }} />
          </Field>
        </div>

        <div className="mt-4">
          <Button onClick={fetchSlots} disabled={!formReady || loadingSlots} loading={loadingSlots} className="w-full">
            Ver horarios disponibles
          </Button>
        </div>

        {slots && slots.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-sm font-semibold text-ink">Elegí el horario</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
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
          </div>
        )}

        {selectedSlot !== null && slots && slots[selectedSlot] && (
          <div className="mt-6 space-y-4">
            <input
              type="text"
              name="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tu nombre" required>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nombre y apellido"
                  maxLength={100}
                  required
                />
              </Field>
              <Field label="Teléfono" required>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+54 11 1234-5678"
                  required
                />
              </Field>
            </div>
            <Field
              label="Email"
              required
              hint="Obligatorio. Te enviamos un enlace para confirmar el turno."
            >
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tucorreo@ejemplo.com"
                autoComplete="email"
                required
              />
            </Field>
            <Field label="Notas" hint="Opcional. Contanos si necesitás algo especial (máx. 500 caracteres).">
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={500}
                placeholder="Ej. Prefiero que me atienda Marcos"
              />
            </Field>
            {TURNSTILE_SITE_KEY && (
              <div className="space-y-1.5">
                <Turnstile key={turnstileKey} siteKey={TURNSTILE_SITE_KEY} onToken={setCaptchaToken} />
                <p className="text-center text-[11px] text-muted">
                  Completá la verificación antes de solicitar el enlace.
                </p>
              </div>
            )}
            <Button onClick={confirm} loading={submitting} className="w-full">
              Enviar enlace de confirmación · {formatTime(slots[selectedSlot].start)} {selectedEmployee ? `· ${selectedEmployee.name}` : ''}
            </Button>
            <p className="text-center text-[11px] text-muted">
              Te vamos a enviar un email con un enlace de un solo uso. El turno se reserva recién cuando lo confirmás.
            </p>
          </div>
        )}
      </Card>

      {services.data && services.data.length > 0 && (
        <div className="mx-auto mt-8 max-w-2xl">
          <p className="mb-3 text-center text-sm text-muted">Servicios</p>
          <div className="flex flex-wrap justify-center gap-2">
            {(services.data ?? []).map((s) => (
              <span key={s.id} className="rounded-full border border-surface-3 bg-surface-1 px-3 py-1.5 text-xs text-muted">
                {s.name} · {formatMoney(s.price)}
              </span>
            ))}
          </div>
        </div>
      )}
    </PublicShell>
  )
}
