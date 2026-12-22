import { useEffect, useRef } from 'react'

interface TurnstileWidgetOptions {
  sitekey: string
  language?: string
  theme?: 'light' | 'dark' | 'auto'
  callback: (token: string) => void
  'expired-callback'?: () => void
  'error-callback'?: () => void
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileWidgetOptions) => string
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

export function Turnstile({
  siteKey,
  onToken,
}: {
  siteKey: string
  onToken: (token: string | null) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetRef = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  onTokenRef.current = onToken

  useEffect(() => {
    let cancelled = false

    function renderWidget() {
      const api = window.turnstile
      if (cancelled || !api || !containerRef.current || widgetRef.current) return
      widgetRef.current = api.render(containerRef.current, {
        sitekey: siteKey,
        language: 'es',
        theme: 'light',
        callback: (token) => onTokenRef.current(token),
        'expired-callback': () => onTokenRef.current(null),
        'error-callback': () => onTokenRef.current(null),
      })
    }

    function ensureScript(): (() => void) | undefined {
      if (window.turnstile) {
        renderWidget()
        return undefined
      }
      const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`)
      if (existing) {
        existing.addEventListener('load', renderWidget)
        return () => existing.removeEventListener('load', renderWidget)
      }
      const script = document.createElement('script')
      script.src = SCRIPT_SRC
      script.async = true
      script.defer = true
      script.addEventListener('load', renderWidget)
      document.head.appendChild(script)
      return () => script.removeEventListener('load', renderWidget)
    }

    const removeLoadListener = ensureScript()

    return () => {
      cancelled = true
      removeLoadListener?.()
      const api = window.turnstile
      if (api && widgetRef.current) {
        try {
          api.remove(widgetRef.current)
        } catch {
          // El widget ya pudo haber sido removido por el script.
        }
        widgetRef.current = null
      }
    }
  }, [siteKey])

  return <div ref={containerRef} className="flex justify-center" />
}
