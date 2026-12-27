import { describe, expect, it } from 'vitest'
import { createSseParser } from './sse'
import type { AiChatSseEvent } from '../types'

function frame(event: AiChatSseEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`
}

const startEvent: AiChatSseEvent = {
  type: 'start',
  data: { conversationId: 'c1', requestId: 'r1', messageId: 'm1' },
}

const textEvent: AiChatSseEvent = {
  type: 'text_delta',
  data: { text: 'Hola' },
}

const doneEvent: AiChatSseEvent = {
  type: 'done',
  data: {
    conversationId: 'c1',
    messageId: 'm1',
    finishReason: 'completed',
    usage: { inputTokens: 10, outputTokens: 4 },
  },
}

describe('createSseParser', () => {
  it('parsea múltiples eventos en orden', () => {
    const events: AiChatSseEvent[] = []
    const parser = createSseParser((event) => events.push(event))

    parser.feed(frame(startEvent) + frame(textEvent) + frame(doneEvent))
    parser.flush()

    expect(events).toEqual([startEvent, textEvent, doneEvent])
  })

  it('reensambla frames partidos en chunks arbitrarios', () => {
    const events: AiChatSseEvent[] = []
    const parser = createSseParser((event) => events.push(event))
    const payload = frame(startEvent) + frame(textEvent) + frame(doneEvent)

    for (let i = 0; i < payload.length; i += 3) {
      parser.feed(payload.slice(i, i + 3))
    }
    parser.flush()

    expect(events).toHaveLength(3)
    expect(events[1]).toEqual(textEvent)
  })

  it('ignora pings/comentarios y descarta frames inválidos', () => {
    const events: AiChatSseEvent[] = []
    const parser = createSseParser((event) => events.push(event))

    parser.feed(': ping\r\n\r\n')
    parser.feed('event: text_delta\r\ndata: no-es-json\r\n\r\n')
    parser.feed('event: text_delta\r\ndata: {"sin":"tipo"}\r\n\r\n')
    parser.feed(
      `event: text_delta\r\ndata: ${JSON.stringify(textEvent)}\r\n\r\n`,
    )
    parser.flush()

    expect(events).toEqual([textEvent])
  })

  it('procesa el último evento sin separador final al hacer flush', () => {
    const events: AiChatSseEvent[] = []
    const parser = createSseParser((event) => events.push(event))

    parser.feed(`event: done\ndata: ${JSON.stringify(doneEvent)}`)
    expect(events).toHaveLength(0)
    parser.flush()
    expect(events).toEqual([doneEvent])
  })
})
