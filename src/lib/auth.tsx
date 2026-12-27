import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { ApiError, api, setAccessToken, setOnUnauthorized } from './api'
import type { AuthUser } from '../types'

const TOKEN_KEY = 'flexio_token'

function readStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

// Sincroniza el token antes del primer render/efectos: los efectos de los
// componentes hijos corren antes que los de AuthProvider y no deben salir sin
// Authorization (un 401 dispararía el logout global).
setAccessToken(readStoredToken())

interface AuthContextValue {
  user: AuthUser | null
  token: string | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  logout: () => void
  isAdmin: boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

function parsePayload(token: string): AuthUser | null {
  try {
    const base64 = token.split('.')[1]
    if (!base64) return null
    const json = atob(base64.replace(/-/g, '+').replace(/_/g, '/'))
    const payload = JSON.parse(json)
    if (!payload || typeof payload.sub !== 'string') return null
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) return null
    return {
      userId: payload.sub,
      email: payload.email ?? '',
      role: payload.role ?? 'STAFF',
      mustChangePassword: payload.mustChangePassword ?? false,
      employeeId: payload.employeeId ?? null,
    }
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => readStoredToken())
  const [user, setUser] = useState<AuthUser | null>(() => {
    const stored = readStoredToken()
    return stored ? parsePayload(stored) : null
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setAccessToken(token)
  }, [token])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setAccessToken(null)
    setToken(null)
    setUser(null)
  }, [])

  const persistToken = useCallback((accessToken: string) => {
    localStorage.setItem(TOKEN_KEY, accessToken)
    setAccessToken(accessToken)
    setToken(accessToken)
  }, [])

  useEffect(() => {
    setOnUnauthorized(logout)
    return () => setOnUnauthorized(null)
  }, [logout])

  useEffect(() => {
    let cancelled = false

    async function refreshProfile() {
      if (!token) {
        setLoading(false)
        return
      }
      const cachedUser = parsePayload(token)
      try {
        const profile = await api.get<AuthUser>('/auth/profile')
        if (!cancelled) setUser(profile)
      } catch (error) {
        if (cancelled) return
        const unauthorized = error instanceof ApiError && error.status === 401
        if (unauthorized || !cachedUser) {
          logout()
        } else {
          // Error transitorio de red/servidor: conservar la sesión guardada.
          setUser(cachedUser)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void refreshProfile()
    return () => {
      cancelled = true
    }
  }, [token, logout])

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.post<{ access_token: string }>('/auth/login', { email, password }, false)
      persistToken(res.access_token)
      const profile = await api.get<AuthUser>('/auth/profile')
      setUser(profile)
    },
    [persistToken],
  )

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const res = await api.patch<{ access_token: string }>('/auth/me/password', {
        currentPassword,
        newPassword,
      })
      // Token nuevo con mustChangePassword=false.
      persistToken(res.access_token)
      const profile = await api.get<AuthUser>('/auth/profile')
      setUser(profile)
    },
    [persistToken],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      loading,
      login,
      changePassword,
      logout,
      isAdmin: user?.role === 'ADMIN',
    }),
    [user, token, loading, login, changePassword, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}
