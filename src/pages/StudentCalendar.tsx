
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import './StudentCalendar.css'

interface CampusEvent {
  id: string
  title: string
  category: string
  description: string
  venue: string
  starts_at: string
  ends_at: string
  poster_path: string | null
}

interface Registration {
  event_id: string
  status: string
}

function StudentCalendar() {
  const navigate = useNavigate()

  const [events, setEvents] = useState<CampusEvent[]>([])
  const [registrations, setRegistrations] = useState<Registration[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadEvents = useCallback(async () => {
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

      const [eventResult, registrationResult] = await Promise.all([
        supabase
          .from('events')
          .select(
            'id, title, category, description, venue, starts_at, ends_at, poster_path'
          )
          .eq('status', 'approved')
          .gte('starts_at', new Date().toISOString())
          .order('starts_at', { ascending: true }),

        supabase
          .from('event_registrations')
          .select('event_id, status')
          .eq('student_id', user.id),
      ])

      if (eventResult.error) throw eventResult.error
      if (registrationResult.error) throw registrationResult.error

      setEvents(eventResult.data || [])
      setRegistrations(registrationResult.data || [])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load upcoming events.'
      )
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    loadEvents()
  }, [loadEvents])

  const registeredEventIds = new Set(
    registrations
      .filter(item => item.status === 'registered')
      .map(item => item.event_id)
  )

  const getPosterUrl = (path: string | null) => {
    if (!path) return null

    return supabase.storage
      .from('event-posters')
      .getPublicUrl(path).data.publicUrl
  }

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })

  const formatTime = (value: string) =>
    new Date(value).toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
    })

  const handleLogout = async () => {
    const { error: logoutError } = await supabase.auth.signOut()

    if (logoutError) {
      setError(logoutError.message)
      return
    }

    navigate('/login', { replace: true })
  }

  return (
    <div className="student-calendar-page">
      <header className="calendar-header">
        <Link to="/student" className="calendar-brand">
          <span className="calendar-brand-icon">C</span>
          CampusEvents
        </Link>

        <nav className="calendar-nav">
          <Link to="/student">Dashboard</Link>
          <Link to="/student/events">Explore Events</Link>
          <span className="calendar-nav-active">Event Calendar</span>
          <button type="button" onClick={handleLogout}>
            Log out
          </button>
        </nav>
      </header>

      <main className="calendar-main">
        <section className="calendar-hero">
          <span>PLAN YOUR CAMPUS EXPERIENCE</span>
          <h1>Upcoming Events</h1>
          <p>
            Stay updated with the exciting events happening at your college.
          </p>

          <div className="calendar-event-count">
            <strong>{events.length}</strong>
            <span>Upcoming approved events</span>
          </div>
        </section>

        <section className="calendar-content">
          <div className="calendar-section-heading">
            <div>
              <span>YOUR EVENT SCHEDULE</span>
              <h2>What's coming up?</h2>
            </div>

            <Link to="/student/events">Explore all events →</Link>
          </div>

          {error && (
            <div className="calendar-error">{error}</div>
          )}

          {loading ? (
            <div className="calendar-empty">
              Loading upcoming events...
            </div>
          ) : events.length === 0 ? (
            <div className="calendar-empty">
              <div className="calendar-empty-icon">▦</div>
              <h3>No upcoming events</h3>
              <p>
                There are currently no approved future events. Check back
                later for new campus activities.
              </p>
              <Link to="/student/events">Browse all events</Link>
            </div>
          ) : (
            <div className="calendar-event-list">
              {events.map(event => {
                const posterUrl = getPosterUrl(event.poster_path)
                const isRegistered = registeredEventIds.has(event.id)

                return (
                  <article className="calendar-event-card" key={event.id}>
                    {posterUrl ? (
                      <img
                        className="calendar-event-poster"
                        src={posterUrl}
                        alt={`${event.title} poster`}
                        loading="lazy"
                      />
                    ) : (
                      <div className="calendar-poster-placeholder">
                        ✳
                      </div>
                    )}

                    <div className="calendar-event-info">
                      <div className="calendar-event-top">
                        <span className="calendar-category">
                          {event.category}
                        </span>

                        <span
                          className={
                            isRegistered
                              ? 'calendar-registration registered'
                              : 'calendar-registration available'
                          }
                        >
                          {isRegistered ? 'Registered' : 'Not registered'}
                        </span>
                      </div>

                      <h3>{event.title}</h3>
                      <p className="calendar-description">
                        {event.description}
                      </p>

                      <div className="calendar-event-meta">
                        <span>📅 {formatDate(event.starts_at)}</span>
                        <span>
                          🕒 {formatTime(event.starts_at)} –{' '}
                          {formatTime(event.ends_at)}
                        </span>
                        <span>📍 {event.venue}</span>
                      </div>

                      <Link
                        to={`/student/events/${event.id}`}
                        className="calendar-details-link"
                      >
                        View event details →
                      </Link>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

export default StudentCalendar
