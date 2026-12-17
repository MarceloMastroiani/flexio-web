import { describe, expect, it } from 'vitest'
import { buildWhatsAppUrl, normalizeWhatsAppPhone } from './whatsapp'

describe('normalizeWhatsAppPhone', () => {
  it('normaliza formatos argentinos comunes', () => {
    expect(normalizeWhatsAppPhone('+54 9 11 1234-5678')).toBe('5491112345678')
    expect(normalizeWhatsAppPhone('5491112345678')).toBe('5491112345678')
    expect(normalizeWhatsAppPhone('011 15-1234-5678')).toBe('5491112345678')
    expect(normalizeWhatsAppPhone('11 15 1234 5678')).toBe('5491112345678')
    expect(normalizeWhatsAppPhone('11 1234-5678')).toBe('5491112345678')
    expect(normalizeWhatsAppPhone('+54 11 1234-5678')).toBe('5491112345678')
    expect(normalizeWhatsAppPhone('0221 15-123-4567')).toBe('5492211234567')
    expect(normalizeWhatsAppPhone('0054 9 11 1234 5678')).toBe('5491112345678')
  })

  it('respeta números internacionales con prefijo', () => {
    expect(normalizeWhatsAppPhone('+1 (555) 123-4567')).toBe('15551234567')
  })

  it('devuelve null para números vacíos o inválidos', () => {
    expect(normalizeWhatsAppPhone(null)).toBeNull()
    expect(normalizeWhatsAppPhone(undefined)).toBeNull()
    expect(normalizeWhatsAppPhone('')).toBeNull()
    expect(normalizeWhatsAppPhone('abc')).toBeNull()
    expect(normalizeWhatsAppPhone('123')).toBeNull()
  })
})

describe('buildWhatsAppUrl', () => {
  it('arma el enlace con mensaje codificado', () => {
    expect(buildWhatsAppUrl('011 15-1234-5678', 'Hola, ¿cómo estás?')).toBe(
      'https://wa.me/5491112345678?text=Hola%2C%20%C2%BFc%C3%B3mo%20est%C3%A1s%3F',
    )
  })

  it('arma el enlace sin mensaje cuando no se envía texto', () => {
    expect(buildWhatsAppUrl('11 1234-5678')).toBe('https://wa.me/5491112345678')
  })

  it('devuelve null si el teléfono no es válido', () => {
    expect(buildWhatsAppUrl('abc', 'Hola')).toBeNull()
    expect(buildWhatsAppUrl(null, 'Hola')).toBeNull()
  })
})
