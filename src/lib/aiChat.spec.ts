import { describe, expect, it } from 'vitest'
import {
  buildChatHistory,
  buildHeatmapMatrix,
  formatChatCell,
  formatMetricValue,
  MAX_CHAT_HISTORY_ITEMS,
} from './aiChat'

describe('formatChatCell', () => {
  it('muestra guion para valores vacíos', () => {
    expect(formatChatCell(null, 'ARS')).toBe('—')
    expect(formatChatCell(undefined, 'number')).toBe('—')
    expect(formatChatCell('', 'text')).toBe('—')
  })

  it('formatea ARS, números, porcentajes y texto', () => {
    expect(formatChatCell(1234.5, 'ARS')).toMatch(/1\.234,50/)
    expect(formatChatCell(1234, 'number')).toBe('1.234')
    expect(formatChatCell('1234', 'number')).toBe('1.234')
    expect(formatChatCell(42.5, 'pct')).toBe('42.5%')
    expect(formatChatCell('42.5', 'pct')).toBe('42.5%')
    expect(formatChatCell('no-numero', 'number')).toBe('no-numero')
    expect(formatChatCell('Efectivo', 'text')).toBe('Efectivo')
  })

  it('formatea fechas date-only sin corrimiento de día', () => {
    expect(formatChatCell('2026-11-20', 'date')).toContain('20')
    expect(formatChatCell('2026-11-20', 'datetime')).toContain('20')
  })
})

describe('formatMetricValue', () => {
  it('formatea según unidad y devuelve guion para null', () => {
    expect(formatMetricValue(null, 'ARS')).toBe('—')
    expect(formatMetricValue(1500.25, 'ARS')).toMatch(/1\.500,25/)
    expect(formatMetricValue(12, 'count')).toBe('12')
    expect(formatMetricValue(83.25, 'pct')).toBe('83.3%')
  })
})

describe('buildChatHistory', () => {
  it('filtra mensajes vacíos y roles inválidos', () => {
    const history = buildChatHistory([
      { role: 'system', content: 'ignorado' },
      { role: 'user', content: '  hola  ' },
      { role: 'assistant', content: '   ' },
      { role: 'assistant', content: 'respuesta' },
    ])

    expect(history).toEqual([
      { role: 'user', content: 'hola' },
      { role: 'assistant', content: 'respuesta' },
    ])
  })

  it('limita a los últimos 12 mensajes y empieza por user', () => {
    const messages = Array.from({ length: 20 }, (_, index) => ({
      role: index % 2 === 0 ? 'user' : 'assistant',
      content: `m${index}`,
    }))
    const history = buildChatHistory([
      { role: 'assistant', content: 'previo' },
      ...messages,
    ])

    expect(history).toHaveLength(MAX_CHAT_HISTORY_ITEMS)
    expect(history[0]?.role).toBe('user')
    expect(history[history.length - 1]?.content).toBe('m19')
  })

  it('recorta contenido mayor a 4000 caracteres', () => {
    const long = 'x'.repeat(5000)
    const history = buildChatHistory([{ role: 'user', content: long }])
    expect(history[0]?.content).toHaveLength(4000)
  })
})

describe('buildHeatmapMatrix', () => {
  it('arma una matriz 7x24 con celdas por día y hora', () => {
    const matrix = buildHeatmapMatrix([
      { weekday: 1, hour: 9, count: 3 },
      { weekday: 7, hour: 23, count: 5 },
      { weekday: 0, hour: 10, count: 99 },
      { weekday: 2, hour: 24, count: 99 },
    ])

    expect(matrix).toHaveLength(7)
    expect(matrix.every((row) => row.length === 24)).toBe(true)
    expect(matrix[0]?.[9]).toBe(3)
    expect(matrix[6]?.[23]).toBe(5)
    expect(matrix[0]?.[10]).toBe(0)
  })
})
