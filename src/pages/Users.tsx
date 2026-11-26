import { useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useData } from '../lib/useData'
import { useToast } from '../components/ui/Toast'
import type { User } from '../types'
import { Button } from '../components/ui/Button'
import { Field, Input } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'
import { Card, ConfirmDialog, EmptyState, PageHeader, Spinner } from '../components/ui/Feedback'
import { Modal } from '../components/ui/Modal'
import { ROLE_LABEL, formatDateShort } from '../lib/format'

type ResetCredentials = { email: string; password: string }

export default function Users() {
  const { toast } = useToast()
  const users = useData(() => api.get<User[]>('/auth'))
  const [creating, setCreating] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [resetTarget, setResetTarget] = useState<User | null>(null)
  const [resetting, setResetting] = useState(false)
  const [credentials, setCredentials] = useState<ResetCredentials | null>(null)

  async function create(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await api.post('/auth', { email: email.trim(), password, role: 'ADMIN' })
      toast('Usuario administrador creado')
      setCreating(false)
      setEmail('')
      setPassword('')
      users.reload()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Error al crear el usuario', 'error')
    } finally {
      setSaving(false)
    }
  }

  async function resetPassword() {
    if (!resetTarget) return
    setResetting(true)
    try {
      const res = await api.patch<{ temporaryPassword: string }>(`/auth/${resetTarget.id}/password`, {})
      setCredentials({ email: resetTarget.email, password: res.temporaryPassword })
      toast('Contraseña restablecida')
      setResetTarget(null)
      users.reload()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Error al restablecer la contraseña', 'error')
    } finally {
      setResetting(false)
    }
  }

  async function copyCredentials() {
    if (!credentials) return
    const text = `Email: ${credentials.email}\nContraseña temporal: ${credentials.password}`
    try {
      await navigator.clipboard.writeText(text)
      toast('Credenciales copiadas')
    } catch {
      toast('No se pudieron copiar las credenciales', 'error')
    }
  }

  return (
    <div>
      <PageHeader
        title="Usuarios"
        subtitle="Cuentas de acceso y restablecimiento de contraseñas"
        actions={<Button onClick={() => setCreating(true)}>+ Nuevo administrador</Button>}
      />

      {users.loading ? (
        <Spinner label="Cargando usuarios…" />
      ) : users.error ? (
        <EmptyState title="No se pudieron cargar los usuarios" subtitle={users.error} />
      ) : (users.data ?? []).length === 0 ? (
        <EmptyState icon="🔐" title="Sin usuarios" />
      ) : (
        <div className="space-y-2">
          {(users.data ?? []).map((u) => (
            <Card key={u.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-3 text-sm font-semibold text-brand-300">
                {u.email[0]?.toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">{u.email}</p>
                <p className="text-xs text-gray-500">Creado el {formatDateShort(u.createdAt)}</p>
              </div>
              {u.mustChangePassword && <Badge tone="amber">Cambio pendiente</Badge>}
              <Badge tone={u.role === 'ADMIN' ? 'violet' : 'gray'}>{ROLE_LABEL[u.role]}</Badge>
              <button
                onClick={() => setResetTarget(u)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-xs text-gray-400 hover:bg-surface-2 hover:text-white"
                title="Restablecer contraseña"
              >
                🔑
              </button>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="Nuevo administrador"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreating(false)}>Cancelar</Button>
            <Button onClick={create} loading={saving} disabled={!email || password.length < 8}>Crear</Button>
          </>
        }
      >
        <form onSubmit={create} className="space-y-4">
          <p className="rounded-lg border border-sky-800/60 bg-sky-950/30 px-3 py-2 text-xs text-sky-300">
            Los empleados STAFF se crean desde la sección Empleados, junto con su disponibilidad.
          </p>
          <Field label="Email" required>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="usuario@mail.com" required />
          </Field>
          <Field label="Contraseña" required hint="Mínimo 8 caracteres.">
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••••" />
          </Field>
        </form>
      </Modal>

      <Modal
        open={!!credentials}
        onClose={() => setCredentials(null)}
        title="Contraseña temporal generada"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCredentials(null)}>Listo</Button>
            <Button onClick={copyCredentials}>Copiar</Button>
          </>
        }
      >
        <p className="mb-4 text-xs text-gray-500">
          Esta contraseña se muestra una sola vez. Compartila con el usuario; al ingresar deberá
          cambiarla.
        </p>
        <div className="space-y-3">
          <Field label="Email">
            <Input readOnly value={credentials?.email ?? ''} />
          </Field>
          <Field label="Contraseña temporal">
            <Input readOnly value={credentials?.password ?? ''} className="font-mono" />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!resetTarget}
        onClose={() => setResetTarget(null)}
        onConfirm={resetPassword}
        loading={resetting}
        title="Restablecer contraseña"
        message={`¿Generar una contraseña temporal para ${resetTarget?.email ?? ''}? Deberá cambiarla al ingresar.`}
        confirmLabel="Restablecer"
      />
    </div>
  )
}
