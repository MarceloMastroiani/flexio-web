import { buildWhatsAppUrl } from '../../lib/whatsapp'

export function WhatsAppButton({
  phone,
  message,
  compact = false,
  className = '',
}: {
  phone: string | null | undefined
  message?: string
  compact?: boolean
  className?: string
}) {
  const url = buildWhatsAppUrl(phone, message)
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors'
  const size = compact ? 'h-7 w-7' : 'h-8 px-2.5'

  if (!url) {
    return (
      <span
        aria-disabled="true"
        title={phone ? 'El teléfono no es válido para WhatsApp' : 'El cliente no tiene teléfono cargado'}
        className={`${base} ${size} cursor-not-allowed border-surface-3 text-gray-600 opacity-50 ${className}`}
      >
        💬
        {!compact && <span>WhatsApp</span>}
      </span>
    )
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title="Abrir WhatsApp"
      className={`${base} ${size} border-emerald-800/60 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/60 ${className}`}
    >
      💬
      {!compact && <span>WhatsApp</span>}
    </a>
  )
}
