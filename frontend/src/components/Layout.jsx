import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: '⌂', roles: ['ADMIN', 'MANAGER'] },
  { to: '/billing', label: 'New Bill', icon: '⦾', roles: ['ADMIN', 'MANAGER', 'CASHIER'] },
  { to: '/invoices', label: 'Invoices', icon: '☰', roles: ['ADMIN', 'MANAGER', 'CASHIER'] },
  { to: '/products', label: 'Products', icon: '▤', roles: ['ADMIN', 'MANAGER'] },
  { to: '/customers', label: 'Customers', icon: '☺', roles: ['ADMIN', 'MANAGER'] },
  { to: '/reports', label: 'GST Reports', icon: '≡', roles: ['ADMIN', 'MANAGER'] },
  { to: '/users', label: 'Users', icon: '⛁', roles: ['ADMIN'] },
  { to: '/settings', label: 'Settings', icon: '⚙', roles: ['ADMIN'] },
]

export default function Layout() {
  const { user, logout } = useAuth()
  const { useLocalLang, toggleLanguage } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role))
  const currentLabel = visibleItems.find((item) => item.to === location.pathname)?.label

  return (
    <div className="app-shell">
      <aside className="sidebar no-print">
        <div className="sidebar-brand">
          Billing<span>Buddy</span>
        </div>
        <nav className="sidebar-nav">
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
            >
              <span className="sidebar-icon">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="main-area">
        <header className="topbar no-print">
          <span className="topbar-title">{currentLabel || 'BillingBuddy'}</span>
          <div className="topbar-user">
            <button className="btn btn-sm btn-ghost" onClick={toggleLanguage} style={{ fontSize: 12 }}>
              {useLocalLang ? '🌐 Local' : '🌐 EN'}
            </button>
            <span style={{ marginLeft: 8 }}>{user.fullName}</span>
            <span className="role-badge">{user.role}</span>
            <button className="btn btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
