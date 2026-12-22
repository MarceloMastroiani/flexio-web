import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ApiError } from '../lib/api'
import { isValidVerificationToken, verifyAppointment } from '../lib/publicBooking'
import { useToast } from '../components/ui/Toast'
import type { VerifiedAppointment } from '../types'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Feedback'
import { PublicShell } from '../components/layout/PublicShell'
import { formatDateLong, formatTime } from '../lib/format'

interface ConfirmError {
  message: string
  status: number
}

export default function ConfirmBooking() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const tokenValid = isValidVerificationToken(token)

  const [result, setResult] = useState<VerifiedAppointment | null>(null)
  const [error, setError] = useState<ConfirmError | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function confirm() {
    if (!tokenValid) return
    setError(null)
    setSubmitting(true)
    try {
      const verified = await verifyAppointment(token)
      setResult(verified)
      toast('Turno confirmado')
    } catch (err) {
      if (err instanceof ApiError) {
        setError({ message: err.message, status: err.status })
      } else {
        setError({ message: 'No se pudo confirmar el turno', status: 0 })
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (!tokenValid) {
    return (
      <PublicShell>
        <Card className="mx-auto max-w-md p-8 text-center">
          <h2 className="text-lg font-medium text-ink">Enlace inválido o vencido</h2>
          <p className="mt-2 text-sm text-muted">
            El enlace no es válido, ya fue utilizado o venció. Pedí un nuevo turno para recibir otro
            email de confirmación.
          </p>
          <Button onClick={() => navigate('/')} className="mt-6 w-full">
            Pedir un nuevo turno
          </Button>
        </Card>
      </PublicShell>
    )
  }

  if (result) {
    return (
      <PublicShell>
        <Card className="mx-auto max-w-md p-8 text-center">
          <h2 className="text-lg font-medium text-ink">Turno confirmado</h2>
          <p className="mt-2 text-sm text-muted">
            Te esperamos el <span className="font-semibold text-ink">{formatDateLong(result.startsAt)}</span>{' '}
            a las <span className="font-semibold text-brand-300">{formatTime(result.startsAt)}</span>.
          </p>
          <p className="mt-1 text-xs text-muted">Con {result.employeeName}</p>
          <div className="mt-6 flex flex-col gap-2">
            <Button onClick={() => navigate('/mi-turno')}>Gestionar mi turno</Button>
            <Button variant="secondary" onClick={() => navigate('/')}>
              Hacer otra reserva
            </Button>
          </div>
        </Card>
      </PublicShell>
    )
  }

  if (error) {
    const retryable = error.status !== 400 && error.status !== 409
    const message =
      error.status === 409
        ? 'El horario elegido ya no está disponible y el enlace quedó usado.'
        : error.message

    return (
      <PublicShell>
        <Card className="mx-auto max-w-md p-8 text-center">
          <h2 className="text-lg font-medium text-ink">No se pudo confirmar el turno</h2>
          <p className="mt-2 text-sm text-muted">{message}</p>
          {!retryable && (
            <p className="mt-2 text-xs text-muted">
              Pedí un nuevo turno para recibir otro enlace de confirmación.
            </p>
          )}
          <div className="mt-6 flex flex-col gap-2">
            {retryable && (
              <Button onClick={() => void confirm()} loading={submitting}>
                Reintentar
              </Button>
            )}
            <Button variant={retryable ? 'secondary' : 'primary'} onClick={() => navigate('/')}>
              Pedir un nuevo turno
            </Button>
          </div>
        </Card>
      </PublicShell>
    )
  }

  return (
    <PublicShell>
      <Card className="mx-auto max-w-md p-8 text-center">
        <h2 className="text-lg font-medium text-ink">Confirmá tu turno</h2>
        <p className="mt-2 text-sm text-muted">
          Hacé clic en el botón para confirmar tu reserva. El enlace es de un solo uso.
        </p>
        <Button onClick={() => void confirm()} loading={submitting} className="mt-6 w-full">
          Confirmar turno
        </Button>
        <p className="mt-4 text-xs text-muted">
          Si no pediste este turno, podés cerrar esta página sin hacer nada.
        </p>
      </Card>
    </PublicShell>
  )
}
