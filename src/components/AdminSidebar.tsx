
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import './AdminSidebar.css'

interface AdminSidebarProps {
  activePage: 'dashboard' | 'users' | 'events' | 'registrations'
}

function AdminSidebar({ activePage }: AdminSidebarProps) {
  const navigate = useNavigate()

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '▦', path: '/admin' },
    { id: 'users', label: 'User Management', icon: '♙', path: '/admin/users' },
    { id: 'events', label: 'Event Management', icon: '▤', path: '/admin/events' },
    { id: 'registrations', label: 'Registration Management', icon: '▣', path: '/admin/registrations' },
  ] as const

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut()

    if (error) {
      window.alert('Logout failed. Please try again.')
      return
    }

    navigate('/login', { replace: true })
  }

  return (
    <aside className="shared-admin-sidebar">
      <Link to="/" className="shared-admin-brand">
        <span className="shared-admin-brand-icon">C</span>
        CampusEvents
      </Link>

      <span className="shared-admin-menu-label">
        ADMINISTRATION
      </span>

      <nav className="shared-admin-navigation">
        {menuItems.map(item => (
          <Link
            key={item.id}
            to={item.path}
            className={`shared-admin-menu-item ${
              activePage === item.id ? 'active' : ''
            }`}
          >
            <span>{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="shared-admin-sidebar-bottom">
        <span>Administrator</span>
        <button type="button" onClick={handleLogout}>
          ↪ Log out
        </button>
      </div>
    </aside>
  )
}

export default AdminSidebar
