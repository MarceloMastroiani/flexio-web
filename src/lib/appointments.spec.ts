import { describe, expect, it } from 'vitest'
import {
  isExtendableStatus,
  isFinalStatus,
  nextStatusOptions,
} from './appointments'

describe('reglas de estado de turnos', () => {
  it('permite las transiciones válidas desde PENDING y CONFIRMED', () => {
    expect(nextStatusOptions('PENDING')).toEqual([
      'PENDING',
      'CONFIRMED',
      'COMPLETED',
      'CANCELLED',
    ])
    expect(nextStatusOptions('CONFIRMED')).toEqual([
      'CONFIRMED',
      'COMPLETED',
      'CANCELLED',
    ])
  })

  it('trata COMPLETED y CANCELLED como estados finales', () => {
    expect(isFinalStatus('COMPLETED')).toBe(true)
    expect(isFinalStatus('CANCELLED')).toBe(true)
    expect(nextStatusOptions('COMPLETED')).toEqual(['COMPLETED'])
    expect(nextStatusOptions('CANCELLED')).toEqual(['CANCELLED'])
  })

  it('solo permite extender turnos activos', () => {
    expect(isExtendableStatus('PENDING')).toBe(true)
    expect(isExtendableStatus('CONFIRMED')).toBe(true)
    expect(isExtendableStatus('COMPLETED')).toBe(false)
    expect(isExtendableStatus('CANCELLED')).toBe(false)
  })
})
