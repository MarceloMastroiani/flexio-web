/**
 * Normaliza un teléfono para usarlo en https://wa.me/<numero>.
 * Devuelve solo dígitos en formato internacional o null si no es válido.
 *
 * Soporta los formatos argentinos más comunes:
 * - +54 9 11 1234-5678 -> 5491112345678
 * - 011 15-1234-5678 -> 5491112345678
 * - 11 1234-5678 -> 5491112345678
 * - +54 11 1234-5678 -> 5491112345678
 * - 0221 15-123-4567 -> 5492211234567
 */
export function normalizeWhatsAppPhone(raw: string | null | undefined): string | null {
  if (!raw) return null

  let input = raw.trim()
  if (!input) return null

  const hasInternationalPrefix = input.startsWith('+') || input.startsWith('00')
  let digits = input.replace(/\D/g, '')
  if (!digits) return null

  if (digits.startsWith('00')) {
    digits = digits.slice(2)
  }

  if (hasInternationalPrefix) {
    if (digits.startsWith('54')) {
      return normalizeArgentinePhone(digits.slice(2))
    }
    return isValidInternationalDigits(digits) ? digits : null
  }

  // Formato local argentino con 0 inicial (ej. 011 15-... o 0221 15-...).
  if (digits.startsWith('0')) {
    digits = digits.slice(1)
  }

  if (digits.startsWith('54')) {
    return normalizeArgentinePhone(digits.slice(2))
  }

  if (digits.length === 10) {
    return `549${digits}`
  }

  if (digits.length === 12) {
    const without15 = stripArgentineMobile15(digits)
    if (without15) return `549${without15}`
  }

  return isValidInternationalDigits(digits) ? digits : null
}

function normalizeArgentinePhone(national: string): string | null {
  let digits = national.startsWith('0') ? national.slice(1) : national

  // Ya viene con el 9 de celular: +54 9 <area> <numero>.
  if (digits.startsWith('9')) {
    const rest = digits.slice(1)
    return rest.length >= 8 ? `549${rest}` : null
  }

  // +54 <area> <numero> (sin 9).
  if (digits.length === 10) {
    return `549${digits}`
  }

  // +54 <area> 15 <numero>.
  if (digits.length === 12) {
    const without15 = stripArgentineMobile15(digits)
    if (without15) return `549${without15}`
  }

  return null
}

/**
 * En el formato local argentino el prefijo móvil "15" va después del código
 * de área (2 a 4 dígitos). El código de área + número suma 10 dígitos.
 */
function stripArgentineMobile15(digits: string): string | null {
  for (let prefixLength = 2; prefixLength <= 4; prefixLength += 1) {
    if (digits.slice(prefixLength, prefixLength + 2) === '15') {
      const without15 = `${digits.slice(0, prefixLength)}${digits.slice(prefixLength + 2)}`
      if (without15.length === 10) return without15
    }
  }
  return null
}

function isValidInternationalDigits(digits: string): boolean {
  return /^\d{8,15}$/.test(digits)
}

export function buildWhatsAppUrl(
  phone: string | null | undefined,
  message?: string,
): string | null {
  const normalized = normalizeWhatsAppPhone(phone)
  if (!normalized) return null

  const text = message?.trim()
  const base = `https://wa.me/${normalized}`
  return text ? `${base}?text=${encodeURIComponent(text)}` : base
}
