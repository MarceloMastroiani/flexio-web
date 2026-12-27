import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { useFeatures } from '../../lib/features'
import { usePresence } from '../../lib/usePresence'
import { CombMark, MenuIcon, NavIcon } from './navIcons'
import './shell.css'

interface NavItem {
  to: string
  label: string
  icon: string
  admin?: boolean
  end?: boolean
  feature?: string
}

const NAV: NavItem[] = [
  { to: '/admin', label: 'Inicio', icon: 'home', end: true },
  { to: '/admin/turnos', label: 'Turnos', icon: 'calendar', admin: false },
  { to: '/admin/servicios', label: 'Servicios', icon: 'scissors', admin: true },
  { to: '/admin/clientes', label: 'Clientes', icon: 'people', admin: true },
  { to: '/admin/empleados', label: 'Empleados', icon: 'person', admin: true },
  { to: '/admin/caja', label: 'Caja', icon: 'cash', admin: true },
  { to: '/admin/usuarios', label: 'Usuarios', icon: 'lock', admin: true },
  { to: '/admin/reportes', label: 'Reportes', icon: 'chart', admin: true },
  { to: '/admin/asistente', label: 'Asistente IA', icon: 'chat', admin: true, feature: 'ai_chat' },
]

export function Layout() {
  const { user, logout, isAdmin } = useAuth()
  const { hasFeature } = useFeatures()
  const [open, setOpen] = useState(false)
  const menu = usePresence(open, 280)
  const location = useLocation()
  const home = location.pathname === '/admin'
  const [shownPath, setShownPath] = useState(location.pathname)
  const [fadePage, setFadePage] = useState(false)
  if (location.pathname !== shownPath) {
    setShownPath(location.pathname)
    setFadePage(true)
  }

  useEffect(() => setOpen(false), [location.pathname])

  const items = NAV.filter(
    (n) => (!n.admin || isAdmin) && (!n.feature || hasFeature(n.feature)),
  )
  const section =
    items.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)))?.label ?? 'Flexio'
  const roleLabel = user?.role === 'ADMIN' ? 'Administrador' : 'Staff'

  return (
    <div className="shell-home">
      {menu.mounted && (
        <button
          type="button"
          className={`shell-scrim${menu.active ? '' : ' is-leaving'}`}
          aria-label="Cerrar menú"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={`shell-aside${open ? ' is-open' : ''}`}>
        <div className="shell-brand">
          <CombMark className="shell-comb" />
          <p>
            Flexio
            <span>Gestión de peluquería</span>
          </p>
        </div>
        <nav className="shell-nav" aria-label="Panel">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) => `shell-link${isActive ? ' is-active' : ''}`}
            >
              <NavIcon name={n.icon} />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="shell-account">
          <div className="shell-who">
            <span className="shell-initial" aria-hidden="true">
              {(user?.email ?? '?')[0]?.toUpperCase()}
            </span>
            <div>
              <p>{user?.email}</p>
              <span>{roleLabel}</span>
            </div>
          </div>
          <Link to="/admin/cambiar-password" className="shell-textbtn">
            Cambiar contraseña
          </Link>
          <button type="button" className="shell-textbtn" onClick={logout}>
            Cerrar sesión
          </button>
        </div>
      </aside>
      <div className="shell-main">
        <header className="shell-top">
          <button type="button" className="shell-menu" aria-label="Abrir menú" onClick={() => setOpen(true)}>
            <MenuIcon />
          </button>
          {!home && <h2 key={section} className={`shell-section${fadePage ? ' motion-fade-in' : ''}`}>{section}</h2>}
          <span className="shell-role">{roleLabel}</span>
        </header>
        <main key={location.pathname} className={`shell-content${fadePage ? ' motion-fade-in' : ''}`}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
