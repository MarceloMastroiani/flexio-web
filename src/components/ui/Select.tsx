import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import { usePresence } from '../../lib/usePresence'

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children' | 'multiple' | 'size'> & {
  children?: ReactNode
}

type OptionItem = {
  value: string
  label: string
  disabled: boolean
  className: string
}

function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children)
  return ''
}

function readOptions(children: ReactNode): OptionItem[] {
  const items: OptionItem[] = []
  Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: string | number; disabled?: boolean; children?: ReactNode; className?: string }>(child)) return
    if (child.type !== 'option') return
    const value = child.props.value == null ? textOf(child.props.children) : String(child.props.value)
    items.push({
      value,
      label: textOf(child.props.children) || value,
      disabled: Boolean(child.props.disabled),
      className: child.props.className ?? '',
    })
  })
  return items
}

export function Select({
  value,
  onChange,
  disabled,
  className = '',
  children,
  id,
  'aria-label': ariaLabel,
}: SelectProps) {
  const options = readOptions(children)
  const selected = options.find((option) => option.value === String(value ?? '')) ?? options[0]
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const menuPresence = usePresence(open, 140)
  const [active, setActive] = useState(0)
  const [box, setBox] = useState({ top: 0, left: 0, minWidth: 0, maxHeight: 240, up: false })

  const parts = className.split(/\s+/).filter(Boolean)
  const widthParts = parts.filter((token) => /^(?:!)?(?:w|min-w|max-w)-/.test(token))
  const buttonClass = parts.filter((token) => !widthParts.includes(token)).join(' ')
  const width = widthParts.length > 0 ? widthParts.join(' ') : 'w-full'
  const height = /\bh-/.test(buttonClass) ? '' : 'h-10'
  const text = /\btext-/.test(buttonClass) ? '' : 'text-sm'

  useLayoutEffect(() => {
    if (!open) return
    function place() {
      const trigger = buttonRef.current
      const menu = menuRef.current
      if (!trigger || !menu) return
      const rect = trigger.getBoundingClientRect()
      const gap = 6
      const spaceBelow = window.innerHeight - rect.bottom - gap - 8
      const spaceAbove = rect.top - gap - 8
      const openUp = spaceBelow < 160 && spaceAbove > spaceBelow
      const maxHeight = Math.max(120, Math.min(280, openUp ? spaceAbove : spaceBelow))
      const heightUsed = Math.min(menu.scrollHeight, maxHeight)
      const top = openUp ? rect.top - heightUsed - gap : rect.bottom + gap
      const menuWidth = Math.max(rect.width, menu.offsetWidth)
      let left = rect.left
      if (left + menuWidth > window.innerWidth - 8) left = Math.max(8, window.innerWidth - 8 - menuWidth)
      setBox({ top, left, minWidth: rect.width, maxHeight, up: openUp })
    }
    place()
    function onScroll(event: Event) {
      const menu = menuRef.current
      if (menu && event.target instanceof Node && menu.contains(event.target)) return
      place()
    }
    window.addEventListener('resize', place)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [menuPresence.mounted, open, options.length])

  useEffect(() => {
    if (!open) return
    function onPointer(event: MouseEvent) {
      const target = event.target as Node
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [open])

  function emit(next: string) {
    onChange?.({ target: { value: next }, currentTarget: { value: next } } as ChangeEvent<HTMLSelectElement>)
  }

  function choose(index: number) {
    const option = options[index]
    if (!option || option.disabled) return
    emit(option.value)
    setOpen(false)
    buttonRef.current?.focus()
  }

  function move(step: number) {
    if (options.length === 0) return
    let index = active
    for (let i = 0; i < options.length; i += 1) {
      index = (index + step + options.length) % options.length
      if (!options[index]?.disabled) {
        setActive(index)
        document.getElementById(`${listId}-${index}`)?.scrollIntoView({ block: 'nearest' })
        return
      }
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        const current = Math.max(0, options.findIndex((option) => option.value === String(value ?? '')))
        setActive(current)
        setOpen(true)
        return
      }
      move(event.key === 'ArrowDown' ? 1 : -1)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!open) {
        const current = Math.max(0, options.findIndex((option) => option.value === String(value ?? '')))
        setActive(current)
        setOpen(true)
      } else {
        choose(active)
      }
    } else if (event.key === 'Escape') {
      setOpen(false)
    } else if (event.key === 'Home' && open) {
      event.preventDefault()
      setActive(0)
    } else if (event.key === 'End' && open) {
      event.preventDefault()
      setActive(options.length - 1)
    }
  }

  function toggle() {
    if (disabled) return
    setOpen((current) => {
      if (!current) {
        const index = options.findIndex((option) => option.value === String(value ?? ''))
        setActive(index >= 0 ? index : 0)
      }
      return !current
    })
  }

  const menu = menuPresence.mounted
    ? createPortal(
        <div
          ref={menuRef}
          id={listId}
          role="listbox"
          style={{ top: box.top, left: box.left, minWidth: box.minWidth, maxHeight: box.maxHeight }}
          className={`fixed z-[80] overflow-y-auto rounded-xl border border-line bg-paper py-1 shadow-[0_12px_28px_-8px_rgba(18,33,30,0.28)] ${menuPresence.active ? (box.up ? 'motion-drop-up' : 'motion-drop') : box.up ? 'motion-drop-up-out' : 'motion-drop-out'}`}
        >
          {options.map((option, index) => {
            const isSelected = option.value === String(value ?? '')
            return (
              <button
                key={`${option.value}-${index}`}
                id={`${listId}-${index}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={option.disabled}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(index)}
                className={`flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left text-sm disabled:cursor-not-allowed disabled:opacity-40 ${
                  option.className || (index === active ? 'bg-surface-2 text-ink' : 'text-ink')
                } ${index === active ? 'outline outline-1 -outline-offset-1 outline-field/40' : ''} ${isSelected ? 'font-semibold' : ''}`}
              >
                <span className="min-w-0">{option.label}</span>
                {isSelected && (
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                    <path d="M5 12.5l4.2 4.2L19 7.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            )
          })}
        </div>,
        document.body,
      )
    : null

  return (
    <div ref={rootRef} className={`relative min-w-0 ${width}`}>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={toggle}
        onKeyDown={onKeyDown}
        className={`flex ${height} ${text} w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3 text-left text-ink outline-none transition-colors hover:border-field focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-field disabled:cursor-not-allowed disabled:opacity-50 ${buttonClass}`}
      >
        <span className="min-w-0 truncate">{selected?.label ?? 'Seleccionar…'}</span>
        <svg viewBox="0 0 24 24" className={`motion-chevron h-4 w-4 shrink-0 text-muted transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${open ? 'rotate-180' : ''}`} aria-hidden="true">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {menu}
    </div>
  )
}
