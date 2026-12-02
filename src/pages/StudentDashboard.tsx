
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import NotificationBell from '../components/NotificationBell'
import './StudentDashboard.css'

interface StudentProfile {
  full_name: string
  email: string
}

function StudentDashboard() {
  const [profile, setProfile] = useState<StudentProfile | null>(null)
  const [registeredCount, setRegisteredCount] = useState(0)
  const [upcomingCount, setUpcomingCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    let active = true

    const loadDashboard = async () => {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError || !user) {
          navigate('/login', { replace: true })
          return
        }

        const [profileResult, registrationsResult, eventsResult] =
          await Promise.all([
            supabase
              .from('profiles')
              .select('full_name, email')
              .eq('id', user.id)
              .single(),

            supabase
              .from('event_registrations')
              .select('id', { count: 'exact', head: true })
              .eq('student_id', user.id)
              .eq('status', 'registered'),

            supabase
              .from('events')
              .select('id', { count: 'exact', head: true })
              .eq('status', 'approved')
              .gte('starts_at', new Date().toISOString()),
          ])

        if (profileResult.error) throw profileResult.error
        if (registrationsResult.error) throw registrationsResult.error
        if (eventsResult.error) throw eventsResult.error

        if (!active) return

        setProfile(profileResult.data)
        setRegisteredCount(registrationsResult.count ?? 0)
        setUpcomingCount(eventsResult.count ?? 0)
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load your student dashboard.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadDashboard()

    return () => {
      active = false
    }
  }, [navigate])

  const handleLogout = async () => {
    const { error: logoutError } = await supabase.auth.signOut()

    if (logoutError) {
      setError('Logout failed. Please try again.')
      return
    }

    navigate('/login', { replace: true })
  }

  if (loading) {
    return <div className="student-loading">Loading your dashboard...</div>
  }

  if (error || !profile) {
    return (
      <div className="student-loading">
        {error || 'Profile unavailable.'}
      </div>
    )
  }

  const firstName = profile.full_name.trim().split(' ')[0] || 'Student'

  const menu = [
    { name: 'Overview', icon: '⌂', to: '/student', active: true },
    { name: 'Explore Events', icon: '✳', to: '/student/events' },
    { name: 'My Registrations', icon: '▤', to: '/student/registrations' },
    { name: 'Event Calendar', icon: '▦', to: '/student/calendar' },
    { name: 'Notifications', icon: '♧', to: '/notifications' },
    { name: 'Certificates', icon: '✧', to: '/student/events' },
  ]

  return (
    <div className="student-layout">
      <aside className="student-sidebar">
        <Link to="/" className="student-brand">
          <span className="brand-icon">C</span>
          <span>
            campus<span className="brand-light">events</span>
          </span>
        </Link>

        <div className="sidebar-label">STUDENT MENU</div>

        <nav className="student-nav">
          {menu.map(item => (
            <Link
              key={item.name}
              to={item.to}
              className={`student-nav-item ${item.active ? 'active' : ''}`}
            >
              <span>{item.icon}</span>
              {item.name}
            </Link>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="student-mini-profile">
            <div className="student-avatar">
              {firstName.charAt(0).toUpperCase()}
            </div>
            <div>
              <strong>{firstName}</strong>
              <span>Student</span>
            </div>
          </div>

          <button className="logout-button" onClick={handleLogout}>
            ↪ Log out
          </button>
        </div>
      </aside>

      <main className="student-main">
        <header className="student-topbar">
          <div>
            <span className="section-kicker">STUDENT PORTAL</span>
            <p>Your campus journey starts here.</p>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
            }}
          >
            <NotificationBell />

            <div className="student-top-avatar">
              {firstName.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <section className="student-welcome">
          <div>
            <span className="welcome-label">YOUR CAMPUS. YOUR MOMENTS.</span>
            <h1>
              Hey, {firstName}! <span>✳</span>
            </h1>
            <p>
              Ready to discover something exciting happening on campus?
            </p>
            <Link to="/student/events" className="welcome-button">
              Explore Campus Events ↗
            </Link>
          </div>
          <div className="welcome-art">C.</div>
        </section>

        <section className="student-stats">
          <div className="student-stat-card">
            <span>REGISTERED EVENTS</span>
            <strong>{registeredCount}</strong>
            <p>Your active event registrations</p>
          </div>

          <div className="student-stat-card">
            <span>UPCOMING EVENTS</span>
            <strong>{upcomingCount}</strong>
            <p>Approved events available to explore</p>
          </div>

          <div className="student-stat-card">
            <span>CERTIFICATES</span>
            <strong>0</strong>
            <p>Certificate management coming next</p>
          </div>
        </section>

        <section className="student-content-card">
          <div className="student-content-heading">
            <div>
              <span className="section-kicker">YOUR ACTIVITIES</span>
              <h2>My registrations</h2>
            </div>
            <Link to="/student/registrations">
              View all ↗
            </Link>
          </div>

          <div className="student-empty">
            <div className="empty-icon">✳</div>

            {registeredCount === 0 ? (
              <>
                <h3>No registrations yet</h3>
                <p>
                  When you register for a college event, your registrations
                  will be reflected in your dashboard.
                </p>
                <Link to="/student/events">Explore events ↗</Link>
              </>
            ) : (
              <>
                <h3>You have {registeredCount} active registrations</h3>
                <p>
                  View your registered events, check attendance and manage
                  your registrations.
                </p>
                <Link to="/student/registrations">
                  Manage registrations ↗
                </Link>
              </>
            )}
          </div>
        </section>

        <section className="student-profile-card">
          <div>
            <span className="section-kicker">YOUR ACCOUNT</span>
            <h2>Student information</h2>
          </div>

          <div className="profile-details">
            <div>
              <span>Full name</span>
              <strong>{profile.full_name}</strong>
            </div>
            <div>
              <span>College email</span>
              <strong>{profile.email}</strong>
            </div>
            <div>
              <span>Account type</span>
              <strong>Student</strong>
            </div>
          </div>
        </section>

        <footer className="student-footer">
          CampusEvents · Made for campus life.
        </footer>
      </main>
    </div>
  )
}

export default StudentDashboard
