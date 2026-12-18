import { useState } from 'react'
import { Activity, ClipboardList, LayoutDashboard, LogOut, Menu, Plus, Shield, Users } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import useAuth from '../context/useAuth'
import { getApiError } from '../lib/api'

export default function AppLayout() {
  const { user, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function handleLogout() {
    setError('')
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (logoutError) {
      setError(getApiError(logoutError, 'Could not log out. Please try again.'))
    }
  }

  const links = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/incidents', label: 'Incidents', icon: ClipboardList },
    { to: '/incidents/new', label: 'Create incident', icon: Plus },
    ...(user?.role === 'admin' ? [{ to: '/engineers', label: 'Engineers', icon: Users }] : []),
  ]

  return (
    <div className="app-shell">
      <header className="mobile-header">
        <button className="icon-button" aria-label="Toggle navigation" onClick={() => setMenuOpen(!menuOpen)}>
          <Menu size={20} />
        </button>
        <span className="brand"><Activity size={19} /> OpsDesk</span>
      </header>
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand sidebar-brand"><span className="brand-mark"><Activity size={19} /></span> OpsDesk</div>
        <div className="workspace-label">INCIDENT OPERATIONS</div>
        <nav className="side-nav" aria-label="Main navigation">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) => `nav-link${isActive ? ' nav-link-active' : ''}`}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="user-card">
            <span className="avatar">{user?.name?.slice(0, 1)?.toUpperCase() || 'U'}</span>
            <div className="user-meta">
              <strong>{user?.name || 'User'}</strong>
              <span>{user?.role === 'admin' ? 'Administrator' : 'Engineer'}</span>
            </div>
            {user?.role === 'admin' && <Shield size={15} className="role-icon" aria-label="Admin" />}
          </div>
          {error && <p className="inline-error" role="alert">{error}</p>}
          <button className="logout-button" onClick={handleLogout}>
            <LogOut size={17} /> Sign out
          </button>
        </div>
      </aside>
      <main className="main-panel">
        <Outlet />
      </main>
    </div>
  )
}
