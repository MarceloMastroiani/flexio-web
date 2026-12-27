import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api } from './api'
import { useAuth } from './auth'
import type { FeatureMetadata } from '../types'

interface FeaturesContextValue {
  features: FeatureMetadata[]
  loading: boolean
  hasFeature: (key: string) => boolean
}

const FeaturesContext = createContext<FeaturesContextValue | null>(null)

/**
 * Carga las features disponibles de la instalación (`GET /api/features`).
 * El backend solo lista las features licenciadas y operativamente habilitadas.
 */
export function FeaturesProvider({ children }: { children: ReactNode }) {
  const { token, user, loading: authLoading } = useAuth()
  const userId = user?.userId ?? null
  const [features, setFeatures] = useState<FeatureMetadata[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (authLoading) return
    if (!token || !userId) {
      setFeatures([])
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    api
      .get<{ features: FeatureMetadata[] }>('/features')
      .then((res) => {
        if (!cancelled) setFeatures(res.features ?? [])
      })
      .catch(() => {
        if (!cancelled) setFeatures([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [authLoading, token, userId])

  const value = useMemo<FeaturesContextValue>(
    () => ({
      features,
      loading,
      hasFeature: (key) => features.some((feature) => feature.key === key),
    }),
    [features, loading],
  )

  return <FeaturesContext.Provider value={value}>{children}</FeaturesContext.Provider>
}

export function useFeatures(): FeaturesContextValue {
  const ctx = useContext(FeaturesContext)
  if (!ctx) throw new Error('useFeatures debe usarse dentro de FeaturesProvider')
  return ctx
}
