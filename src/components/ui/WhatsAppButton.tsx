import { buildWhatsAppUrl } from '../../lib/whatsapp'

function WhatsAppMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.74.46 3.44 1.34 4.94L2 22l5.39-1.41a10 10 0 0 0 4.65 1.18h.01c5.46 0 9.89-4.4 9.89-9.83C21.94 6.4 17.5 2 12.04 2zm5.76 13.9c-.24.68-1.4 1.25-1.94 1.33-.5.07-1.12.1-1.81-.11-.41-.13-.95-.31-1.63-.61-2.87-1.24-4.74-4.13-4.88-4.32-.14-.19-1.16-1.54-1.16-2.94s.73-2.08 1-2.37c.24-.27.64-.39 1.02-.39.12 0 .23 0 .33.01.3.01.44.03.64.49.24.58.82 2 .89 2.15.07.14.12.32.02.51-.09.19-.14.31-.28.48-.14.16-.29.36-.42.48-.14.13-.28.28-.12.54.16.26.71 1.17 1.52 1.89 1.05.93 1.93 1.22 2.2 1.36.28.14.44.12.6-.07.16-.19.7-.81.88-1.09.19-.28.37-.23.63-.14.26.09 1.64.77 1.92.91.28.14.47.21.54.32.07.12.07.68-.17 1.36z"
      />
    </svg>
  )
}

export function WhatsAppButton({
  phone,
  message,
  compact = false,
  quiet = false,
  className = '',
}: {
  phone: string | null | undefined
  message?: string
  compact?: boolean
  quiet?: boolean
  className?: string
}) {
  const url = buildWhatsAppUrl(phone, message)
  const base = 'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors'
  const size = compact ? 'h-8 w-8' : 'h-8 px-2.5'
  const tone = quiet
    ? 'border-line bg-paper text-[#128C7E] hover:bg-surface-2'
    : 'border-[#8fceb0] bg-[#25D366] text-white hover:bg-[#1ebe5a]'

  if (!url) {
    return (
      <span
        aria-disabled="true"
        title={phone ? 'El teléfono no es válido para WhatsApp' : 'El cliente no tiene teléfono cargado'}
        className={`${base} ${size} cursor-not-allowed border-line text-muted opacity-50 ${className}`}
      >
        <WhatsAppMark />
        {!compact && <span>WhatsApp</span>}
      </span>
    )
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Abrir WhatsApp"
      title="Abrir WhatsApp"
      className={`${base} ${size} ${tone} ${className}`}
    >
      <WhatsAppMark />
      {!compact && <span>WhatsApp</span>}
    </a>
  )
}
