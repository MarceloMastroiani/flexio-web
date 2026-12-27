import { api } from './api'
import { formatDateShort, formatMoney, formatPct } from './format'
import type {
  AiChatConversationMessagesResponse,
  AiChatConversationsResponse,
  AiChatHistoryItem,
  AiChatSseEvent,
} from '../types'

export const MAX_CHAT_MESSAGE_LENGTH = 2000
export const MAX_CHAT_HISTORY_ITEMS = 12
const MAX_HISTORY_CONTENT = 4000

const numberFormatter = new Intl.NumberFormat('es-AR')
const dateTimeFormatter = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function formatCount(value: number): string {
  return numberFormatter.format(value)
}

export function formatChatCell(
  value: string | number | null | undefined,
  format?: 'text' | 'ARS' | 'number' | 'pct' | 'date' | 'datetime',
): string {
  if (value === null || value === undefined || value === '') return '—'

  switch (format) {
    case 'ARS':
      return formatMoney(value)
    case 'number': {
      const n = Number(value)
      return Number.isNaN(n) ? String(value) : formatCount(n)
    }
    case 'pct': {
      const n = Number(value)
      return Number.isNaN(n) ? String(value) : formatPct(n)
    }
    case 'date':
      return formatDateShort(String(value))
    case 'datetime': {
      const text = String(value)
      if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return formatDateShort(text)
      const date = new Date(text)
      if (Number.isNaN(date.getTime())) return text
      return dateTimeFormatter.format(date)
    }
    default:
      return String(value)
  }
}

export function formatMetricValue(
  value: number | null,
  unit: 'ARS' | 'count' | 'pct',
): string {
  if (value === null || Number.isNaN(value)) return '—'
  if (unit === 'ARS') return formatMoney(value)
  if (unit === 'pct') return formatPct(value)
  return formatCount(value)
}

export function formatChatTimestamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return dateTimeFormatter.format(date)
}

export function buildChatHistory(
  messages: { role: string; content: string }[],
): AiChatHistoryItem[] {
  const items: AiChatHistoryItem[] = []

  for (const message of messages) {
    if (message.role !== 'user' && message.role !== 'assistant') continue
    const content = message.content.trim()
    if (!content) continue
    items.push({
      role: message.role,
      content: content.slice(0, MAX_HISTORY_CONTENT),
    })
  }

  const sliced = items.slice(-MAX_CHAT_HISTORY_ITEMS)
  while (sliced.length > 0 && sliced[0]?.role !== 'user') sliced.shift()
  return sliced
}

export function buildHeatmapMatrix(
  cells: { weekday: number; hour: number; count: number }[],
): number[][] {
  const matrix = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0))

  for (const cell of cells) {
    const row = matrix[cell.weekday - 1]
    if (!row) continue
    if (cell.hour < 0 || cell.hour > 23) continue
    row[cell.hour] = cell.count
  }

  return matrix
}

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  return search.toString()
}

export const aiChatApi = {
  listConversations: (cursor?: string, limit = 30) =>
    api.get<AiChatConversationsResponse>(
      `/ai-chat/conversations?${queryString({ limit, cursor })}`,
    ),

  getConversationMessages: (id: string) =>
    api.get<AiChatConversationMessagesResponse>(
      `/ai-chat/conversations/${encodeURIComponent(id)}/messages`,
    ),

  deleteConversation: (id: string) =>
    api.del<void>(`/ai-chat/conversations/${encodeURIComponent(id)}`),

  sendMessage: (
    payload: {
      message: string
      conversationId?: string
      history?: AiChatHistoryItem[]
    },
    onEvent: (event: AiChatSseEvent) => void,
    signal?: AbortSignal,
  ) => api.postSse('/ai-chat/messages', payload, onEvent, signal),
}
