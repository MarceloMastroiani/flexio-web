import { describe, expect, it } from 'vitest'
import { isValidVerificationToken } from './publicBooking'

describe('validación del token de verificación', () => {
  it('acepta tokens base64url de 43 caracteres', () => {
    expect(isValidVerificationToken('a'.repeat(43))).toBe(true)
    expect(isValidVerificationToken('AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_abcde')).toBe(true)
  })

  it('rechaza tokens con largo o caracteres inválidos', () => {
    expect(isValidVerificationToken('')).toBe(false)
    expect(isValidVerificationToken('a'.repeat(42))).toBe(false)
    expect(isValidVerificationToken('a'.repeat(44))).toBe(false)
    expect(isValidVerificationToken(`${'a'.repeat(42)}+`)).toBe(false)
    expect(isValidVerificationToken(`${'a'.repeat(42)}/`)).toBe(false)
  })
})
