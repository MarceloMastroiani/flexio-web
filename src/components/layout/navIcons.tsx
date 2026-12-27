const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

export function NavIcon({ name }: { name: string }) {
  return (
    <svg className="shell-icon" viewBox="0 0 24 24" aria-hidden="true">
      {name === 'home' && <path {...stroke} d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" />}
      {name === 'calendar' && (
        <>
          <rect {...stroke} x="3.5" y="5" width="17" height="15" rx="2" />
          <path {...stroke} d="M3.5 9.5h17M8 3.5v3M16 3.5v3" />
        </>
      )}
      {name === 'scissors' && (
        <>
          <circle {...stroke} cx="6.5" cy="7" r="2.25" />
          <circle {...stroke} cx="6.5" cy="17" r="2.25" />
          <path {...stroke} d="M8.5 8.5 20 18M8.5 15.5 20 6" />
        </>
      )}
      {name === 'people' && (
        <>
          <circle {...stroke} cx="9" cy="8" r="2.25" />
          <path {...stroke} d="M4.5 18.5v-1.2A3.3 3.3 0 0 1 7.8 14h2.4a3.3 3.3 0 0 1 3.3 3.3v1.2" />
          <circle {...stroke} cx="16.5" cy="8.5" r="1.75" />
          <path {...stroke} d="M16 14.2h.6A3 3 0 0 1 19.5 17v1.5" />
        </>
      )}
      {name === 'person' && (
        <>
          <circle {...stroke} cx="12" cy="8" r="2.5" />
          <path {...stroke} d="M6.5 19v-1.4A4 4 0 0 1 10.5 13.5h3A4 4 0 0 1 17.5 17.6V19" />
        </>
      )}
      {name === 'cash' && (
        <>
          <rect {...stroke} x="3.5" y="6" width="17" height="12" rx="2" />
          <circle {...stroke} cx="12" cy="12" r="2.25" />
        </>
      )}
      {name === 'lock' && (
        <>
          <rect {...stroke} x="5" y="10.5" width="14" height="9" rx="2" />
          <path {...stroke} d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
        </>
      )}
      {name === 'chart' && <path {...stroke} d="M5 19V10M12 19V5M19 19v-7" />}
      {name === 'chat' && (
        <>
          <path {...stroke} d="M4 5.5h16v10.5H9.5L4 19.5z" />
          <path {...stroke} d="M8 9.25h8M8 12.5h5" />
        </>
      )}
    </svg>
  )
}

export function CombMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 88 120" aria-hidden="true">
      <path {...stroke} d="M18 10h10a4 4 0 0 1 4 4v92a4 4 0 0 1-4 4H18a6 6 0 0 1-6-6V16a6 6 0 0 1 6-6z" />
      <path {...stroke} d="M32 24h44" />
      <path {...stroke} d="M32 40h44" />
      <path {...stroke} d="M32 56h26" />
      <path {...stroke} d="M32 72h44" />
      <path {...stroke} d="M32 88h44" />
      <path {...stroke} d="M32 104h44" />
    </svg>
  )
}

export function MenuIcon() {
  return (
    <svg className="shell-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path {...stroke} d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  )
}
