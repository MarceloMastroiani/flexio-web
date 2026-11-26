import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { Spinner } from '../ui/Feedback'

export function ProtectedRoute({
  children,
  allowPendingPasswordChange = false,
}: {
  children: ReactNode
  allowPendingPasswordChange?: boolean
}) {
  const { user, loading } = useAuth()
  if (loading) return <Spinner label="Cargando sesión…" />
  if (!user) return <Navigate to="/admin/login" replace />
  if (user.mustChangePassword && !allowPendingPasswordChange) {
    return <Navigate to="/admin/cambiar-password" replace />
  }
  return <>{children}</>
}

export function AdminRoute({ children }: { children: ReactNode }) {
  const { user, loading, isAdmin } = useAuth()
  if (loading) return <Spinner label="Cargando sesión…" />
  if (!user) return <Navigate to="/admin/login" replace />
  if (user.mustChangePassword) return <Navigate to="/admin/cambiar-password" replace />
  if (!isAdmin) return <Navigate to="/admin" replace />
  return <>{children}</>
}
