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
    <div className="flex min-h-screen items-center justify-center bg-sheet px-4">
      <div className="relative w-full max-w-sm">
        <div className="mb-8 text-center">
          <div>
            <h1 className="text-3xl font-medium text-ink">Cambiar contraseña</h1>
            <p className="mt-1 text-sm text-muted">
              {user?.email ?? 'Tu cuenta'} tiene una contraseña temporal.
            </p>
          </div>
        </div>

        <form
          onSubmit={onSubmit}
          className="rounded-xl border border-line bg-paper p-6"
        >
          <p className="mb-4 rounded-xl border border-[#e2cf9a] bg-[#f4e7c8] px-3 py-2 text-xs text-[#6b4e12]">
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
              <div className="rounded-xl border border-[#e2b2aa] bg-[#f8e8e4] px-3 py-2 text-xs text-[#6e2424]">
                {error}
              </div>
            )}
            <Button type="submit" loading={submitting} className="w-full">
              Guardar contraseña
            </Button>
            <Button type="button" variant="secondary" className="w-full" onClick={logout}>
              Cerrar sesión
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
