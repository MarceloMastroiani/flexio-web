import type { AiChatSseEvent } from '../types'

export interface SseParser {
  feed: (chunk: string) => void
  flush: () => void
}

const SEPARATOR = /\r?\n\r?\n/

function parseBlock(block: string, onEvent: (event: AiChatSseEvent) => void): void {
  const dataLines: string[] = []

  for (const rawLine of block.split('\n')) {
    const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine
    if (!line || line.startsWith(':')) continue

    const colon = line.indexOf(':')
    const field = colon === -1 ? line : line.slice(0, colon)
    let value = colon === -1 ? '' : line.slice(colon + 1)
    if (value.startsWith(' ')) value = value.slice(1)

    if (field === 'data') dataLines.push(value)
  }

  if (dataLines.length === 0) return

  let parsed: unknown
  try {
    parsed = JSON.parse(dataLines.join('\n'))
  } catch {
    return
  }

  if (!parsed || typeof parsed !== 'object') return
  const record = parsed as Record<string, unknown>
  if (typeof record.type !== 'string' || !('data' in record)) return

  onEvent(parsed as AiChatSseEvent)
}

/**
 * Parser incremental de SSE: acepta chunks arbitrarios (incluso cortados a
 * mitad de un JSON o de un separador), ignora comentarios/pings y frames
 * inválidos.
 */
export function createSseParser(onEvent: (event: AiChatSseEvent) => void): SseParser {
  let buffer = ''

  function drain(): void {
    for (;;) {
      const match = SEPARATOR.exec(buffer)
      if (!match) return
      const block = buffer.slice(0, match.index)
      buffer = buffer.slice(match.index + match[0].length)
      parseBlock(block, onEvent)
    }
  }

  return {
    feed(chunk) {
      if (!chunk) return
      buffer += chunk
      drain()
    },
    flush() {
      if (buffer.trim()) parseBlock(buffer, onEvent)
      buffer = ''
    },
  }
}
