
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AdminSidebar from '../components/AdminSidebar.tsx'
import NotificationBell from '../components/NotificationBell'
import './AdminDashboard.css'

interface AdminStats {
  total_users: number
  total_students: number
  total_organizers: number
  total_faculty: number
  total_events: number
  pending_events: number
  approved_events: number
  total_registrations: number
  active_registrations: number
}

const initialStats: AdminStats = {
  total_users: 0,
  total_students: 0,
  total_organizers: 0,
  total_faculty: 0,
  total_events: 0,
  pending_events: 0,
  approved_events: 0,
  total_registrations: 0,
  active_registrations: 0,
}

function AdminDashboard() {
  const navigate = useNavigate()
  const [stats, setStats] = useState<AdminStats>(initialStats)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadStats = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        navigate('/login', { replace: true })
        return
      }

      const { data, error: statsError } = await supabase.rpc(
        'get_admin_dashboard_stats'
      )

      if (statsError) throw statsError

      const result = Array.isArray(data) ? data[0] : data

      if (!result) {
        throw new Error('Dashboard statistics were not returned.')
      }

      setStats(result as AdminStats)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load admin dashboard.'
      )
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    loadStats()
  }, [loadStats])

  const cards = [
    {
      label: 'Total Users',
      value: stats.total_users,
      description: 'All registered accounts',
      icon: '♙',
    },
    {
      label: 'Students',
      value: stats.total_students,
      description: 'Student accounts',
      icon: '♧',
    },
    {
      label: 'Organizers',
      value: stats.total_organizers,
      description: 'Organizer accounts',
      icon: '▣',
    },
    {
      label: 'Faculty',
      value: stats.total_faculty,
      description: 'Faculty accounts',
      icon: '⌂',
    },
    {
      label: 'Total Events',
      value: stats.total_events,
      description: 'All event submissions',
      icon: '▦',
    },
    {
      label: 'Pending Events',
      value: stats.pending_events,
      description: 'Awaiting faculty review',
      icon: '◷',
    },
    {
      label: 'Approved Events',
      value: stats.approved_events,
      description: 'Approved for students',
      icon: '✓',
    },
    {
      label: 'Registrations',
      value: stats.total_registrations,
      description: 'All registration records',
      icon: '▤',
    },
    {
      label: 'Active Registrations',
      value: stats.active_registrations,
      description: 'Currently registered',
      icon: '↗',
    },
  ]

  return (
    <div className="admin-layout">
      <AdminSidebar activePage="dashboard" />

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <span>PLATFORM CONTROL CENTER</span>
            <h1>Admin Dashboard</h1>
            <p>Monitor and manage your CampusEvents platform.</p>
          </div>

          <div className="admin-topbar-actions">
            <NotificationBell />
            <div className="admin-avatar">A</div>
          </div>
        </header>

        {error && (
          <div className="admin-error">
            <strong>Unable to load dashboard</strong>
            <p>{error}</p>
            <button type="button" onClick={loadStats}>
              Try again
            </button>
          </div>
        )}

        <section className="admin-welcome">
          <div>
            <span>OVERVIEW</span>
            <h2>Your platform at a glance</h2>
            <p>
              Track users, event submissions and registrations from one place.
            </p>
          </div>

          <button
            type="button"
            className="admin-refresh-button"
            onClick={loadStats}
            disabled={loading}
          >
            ↻ {loading ? 'Refreshing...' : 'Refresh data'}
          </button>
        </section>

        <section className="admin-stats-grid">
          {cards.map(card => (
            <article className="admin-stat-card" key={card.label}>
              <div className="admin-stat-top">
                <span>{card.label}</span>
                <span className="admin-stat-icon">{card.icon}</span>
              </div>

              <strong>
                {loading ? '—' : card.value.toLocaleString('en-IN')}
              </strong>

              <p>{card.description}</p>
            </article>
          ))}
        </section>

        <section className="admin-quick-info">
          <div>
            <span className="admin-section-kicker">USER MANAGEMENT</span>
            <h2>Manage platform accounts</h2>
            <p>
              View registered accounts, search users and manage their assigned
              roles.
            </p>
          </div>

          <Link to="/admin/users" className="admin-users-link">
            Manage Users →
          </Link>
        </section>

        <footer className="admin-footer">
          CampusEvents · Administrator Workspace
        </footer>
      </main>
    </div>
  )
}

export default AdminDashboard
