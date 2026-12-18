export function TrashButton({
  label,
  onClick,
  className = '',
}: {
  label: string
  onClick: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Eliminar"
      aria-label={label}
      className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#e7c4be] bg-paper text-[#c0392b] hover:bg-[#f8e8e4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-field ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
        <path d="M4.5 7h15" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        <path d="M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        <path d="M6.5 7l.7 12.1a1.2 1.2 0 0 0 1.2 1.1h7.2a1.2 1.2 0 0 0 1.2-1.1L17.5 7" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
        <path d="M10 11v5.5M14 11v5.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
    </button>
  )
}
