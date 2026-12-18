import { useEffect, useState } from 'react'

/** Keeps an overlay mounted long enough to play its exit. */
export function usePresence(open: boolean, duration = 160) {
  const [mounted, setMounted] = useState(open)
  const [active, setActive] = useState(open)

  if (open && !mounted) {
    setMounted(true)
    setActive(true)
  }

  useEffect(() => {
    if (open) {
      setActive(true)
      return
    }
    if (!mounted) return
    setActive(false)
    const id = window.setTimeout(() => setMounted(false), duration)
    return () => window.clearTimeout(id)
  }, [open, mounted, duration])

  return { mounted, active }
}
