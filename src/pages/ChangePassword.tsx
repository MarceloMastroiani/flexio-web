import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useToast } from '../components/ui/Toast'
import { ApiError } from '../lib/api'
import { Button } from '../components/ui/Button'
import { Field, Input } from '../components/ui/Input'

export default function ChangePassword() {
  const { user, changePassword, logout } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (newPassword.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('La nueva contraseña y su confirmación no coinciden')
      return
    }
    if (newPassword === currentPassword) {
      setError('La nueva contraseña debe ser distinta de la actual')
      return
    }

    setSubmitting(true)
    try {
      await changePassword(currentPassword, newPassword)
      toast('Contraseña actualizada')
      navigate('/admin', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cambiar la contraseña')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-0 px-4">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-96 w-[42rem] -translate-x-1/2 rounded-full bg-brand-700/20 blur-[120px]" />
      </div>

      <div className="relative w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-2xl shadow-lg shadow-brand-900/50">
            🔐
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Cambiar contraseña</h1>
            <p className="mt-1 text-sm text-gray-500">
              {user?.email ?? 'Tu cuenta'} tiene una contraseña temporal.
            </p>
          </div>
        </div>

        <form
          onSubmit={onSubmit}
          className="rounded-2xl border border-surface-3 bg-surface-1/90 p-6 shadow-2xl backdrop-blur"
        >
          <p className="mb-4 rounded-lg border border-amber-800/60 bg-amber-950/30 px-3 py-2 text-xs text-amber-300">
            Para continuar tenés que elegir una contraseña nueva de al menos 8 caracteres.
          </p>
          <div className="space-y-4">
            <Field label="Contraseña temporal actual" required>
              <Input
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </Field>
            <Field label="Nueva contraseña" required hint="Mínimo 8 caracteres.">
              <Input
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </Field>
            <Field label="Repetir nueva contraseña" required>
              <Input
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </Field>
            {error && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-950/50 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}
            <Button type="submit" loading={submitting} className="w-full">
              Guardar contraseña
            </Button>
            <button
              type="button"
              onClick={logout}
              className="w-full text-center text-xs text-gray-500 transition-colors hover:text-gray-300"
            >
              Cerrar sesión
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
