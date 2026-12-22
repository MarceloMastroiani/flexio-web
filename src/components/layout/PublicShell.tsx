import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-sheet px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between">
          <Link to="/" className="font-[Petrona] text-2xl font-medium text-ink">
            Flexio
          </Link>
          <Link to="/mi-turno" className="text-sm font-medium text-field hover:underline">
            Mi turno
          </Link>
        </div>
        {children}
      </div>
    </div>
  )
}
