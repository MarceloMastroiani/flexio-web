import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { ApiError } from '../lib/api'
import './login.css'

const slotMarks = [0, 1, 2, 3, 4, 5, 6, 7]

export default function Login() {
  const { login, user, loading } = useAuth()
  const navigate = useNavigate()
  const errorRef = useRef<HTMLParagraphElement>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (error) errorRef.current?.focus()
  }, [error])

  if (!loading && user) return <Navigate to="/admin" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(email.trim(), password)
      navigate('/admin', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo iniciar sesión')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login">
      <section className="login-stage" aria-label="Flexio">
        <div>
          <CombMark />
          <p className="login-word">Flexio</p>
          <p className="login-line">Gestión de tu peluquería</p>
        </div>
        <div className="login-slots" aria-hidden="true">
          {slotMarks.map((mark) => (
            <span key={mark} />
          ))}
        </div>
      </section>

      <main className="login-sheet">
        <form className="login-form" onSubmit={onSubmit} noValidate={false}>
          <h1>Iniciar sesión</h1>
          <div className="login-fields">
            <label className="login-label">
              Email
              <span className="login-control">
                <MailIcon />
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="tucorreo@ejemplo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'login-error' : undefined}
                />
              </span>
            </label>

            <label className="login-label">
              Contraseña
              <span className="login-control">
                <LockIcon />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  placeholder="Tu contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'login-error' : undefined}
                />
                <button
                  type="button"
                  className="login-reveal"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  onClick={() => setShowPassword((open) => !open)}
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </span>
            </label>

            {error && (
              <p id="login-error" className="login-error" role="alert" tabIndex={-1} ref={errorRef}>
                {error}
              </p>
            )}

            <button type="submit" className="login-submit" disabled={submitting}>
              {submitting && <span className="login-spinner" aria-hidden="true" />}
              Ingresar
            </button>
          </div>
        </form>
      </main>
    </div>
  )
}

function CombMark() {
  return (
    <svg className="login-mark" viewBox="0 0 88 120" aria-hidden="true">
      <path pathLength="1" d="M18 10h10a4 4 0 0 1 4 4v92a4 4 0 0 1-4 4H18a6 6 0 0 1-6-6V16a6 6 0 0 1 6-6z" />
      <path pathLength="1" d="M32 24h44" />
      <path pathLength="1" d="M32 40h44" />
      <path pathLength="1" d="M32 56h26" />
      <path pathLength="1" d="M32 72h44" />
      <path pathLength="1" d="M32 88h44" />
      <path pathLength="1" d="M32 104h44" />
    </svg>
  )
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
      <path d="M4 7l8 6 8-6" />
    </svg>
  )
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="10.5" width="14" height="9" rx="2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </svg>
  )
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.25" />
    </svg>
  )
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 5.5l16 13" />
      <path d="M9.2 9.4A3.2 3.2 0 0 0 12 15.2c.7 0 1.3-.2 1.8-.6" />
      <path d="M6.2 7.6C4.2 9 2.5 12 2.5 12S6 17.5 12 17.5c1.3 0 2.5-.3 3.5-.8" />
      <path d="M10 6.7C10.6 6.6 11.3 6.5 12 6.5c6 0 9.5 5.5 9.5 5.5a16 16 0 0 1-2.2 2.6" />
    </svg>
  )
}
