import { createSseParser } from './sse'
import type { AiChatSseEvent } from '../types'

const BASE_URL = '/api'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

let accessToken: string | null = null
let onUnauthorized: (() => void) | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function setOnUnauthorized(cb: (() => void) | null) {
  onUnauthorized = cb
}

interface RequestOptions extends RequestInit {
  auth?: boolean
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { auth = true, headers, ...rest } = options

  const finalHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(headers as Record<string, string>),
  }

  if (auth && accessToken) {
    finalHeaders['Authorization'] = `Bearer ${accessToken}`
  }

  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...rest,
      headers: finalHeaders,
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (res.status === 401 && onUnauthorized) {
    onUnauthorized()
  }

  let body: unknown = null
  const text = await res.text()
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      body = text
    }
  }

  if (!res.ok) {
    if (res.status === 429) {
      throw new ApiError(429, 'Demasiadas solicitudes. Esperá un momento e intentá de nuevo.')
    }
    const message = extractError(body) ?? `Error ${res.status}`
    throw new ApiError(res.status, message)
  }

  return body as T
}

function extractError(body: unknown): string | null {
  if (typeof body === 'string') return body
  if (body && typeof body === 'object') {
    const b = body as Record<string, unknown>
    if (typeof b.message === 'string') return b.message
    if (Array.isArray(b.message)) return b.message.join('. ')
    if (typeof b.error === 'string') return b.error
  }
  return null
}

async function readErrorBody(res: Response): Promise<unknown> {
  try {
    const text = await res.text()
    if (!text) return null
    try {
      return JSON.parse(text)
    } catch {
      return text
    }
  } catch {
    return null
  }
}

/**
 * POST que consume una respuesta SSE con el JWT actual.
 * Los errores previos al stream (401/404/429/503/…) se convierten en ApiError.
 */
export async function postSse(
  path: string,
  data: unknown,
  onEvent: (event: AiChatSseEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  }
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`

  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
      ...(signal ? { signal } : {}),
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (res.status === 401 && onUnauthorized) onUnauthorized()

  if (!res.ok) {
    const body = await readErrorBody(res)
    if (res.status === 429) {
      const serverMessage = extractError(body)
      const generic = !serverMessage || /throttl|too many requests/i.test(serverMessage)
      throw new ApiError(
        429,
        generic
          ? 'Demasiadas solicitudes. Esperá un momento e intentá de nuevo.'
          : serverMessage,
      )
    }
    throw new ApiError(res.status, extractError(body) ?? `Error ${res.status}`)
  }

  if (!res.body) {
    throw new ApiError(0, 'El servidor no devolvió respuesta')
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  const parser = createSseParser(onEvent)

  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (value) parser.feed(decoder.decode(value, { stream: true }))
    }
    parser.feed(decoder.decode())
    parser.flush()
  } finally {
    reader.releaseLock()
  }
}

export const api = {
  get: <T>(path: string, auth = true) => request<T>(path, { auth, method: 'GET' }),
  post: <T>(path: string, data?: unknown, auth = true) =>
    request<T>(path, { auth, method: 'POST', body: data !== undefined ? JSON.stringify(data) : undefined }),
  patch: <T>(path: string, data?: unknown, auth = true) =>
    request<T>(path, { auth, method: 'PATCH', body: data !== undefined ? JSON.stringify(data) : undefined }),
  del: <T>(path: string, auth = true) => request<T>(path, { auth, method: 'DELETE' }),
  postSse,
}
