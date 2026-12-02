
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import NotificationBell from '../components/NotificationBell'
import './OrganizerDashboard.css'

interface EventItem {
  id: string
  title: string
  category: string
  venue: string
  starts_at: string
  status: string
  registrationCount: number
}

function OrganizerDashboard() {
  const [events, setEvents] = useState<EventItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const navigate = useNavigate()

  const loadEvents = async () => {
    setLoading(true)
    setError('')

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        setError('Please log in again.')
        return
      }

      const { data, error: queryError } = await supabase
        .from('events')
        .select('id, title, category, venue, starts_at, status')
        .eq('created_by', user.id)
        .order('created_at', { ascending: false })

      if (queryError) {
        setError(queryError.message)
        return
      }

      const eventList = data || []

      if (eventList.length === 0) {
        setEvents([])
        return
      }

      const eventIds = eventList.map(event => event.id)

      const { data: registrations, error: registrationError } =
        await supabase
          .from('event_registrations')
          .select('event_id')
          .in('event_id', eventIds)
          .eq('status', 'registered')

      if (registrationError) {
        setError(
          `Unable to load registration counts: ${registrationError.message}`
        )
        return
      }

      const registrationCounts: Record<string, number> = {}

      registrations?.forEach(registration => {
        registrationCounts[registration.event_id] =
          (registrationCounts[registration.event_id] || 0) + 1
      })

      setEvents(
        eventList.map(event => ({
          ...event,
          registrationCount: registrationCounts[event.id] || 0,
        }))
      )
    } catch {
      setError('Something went wrong while loading your events.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadEvents()
  }, [])

  const handleLogout = async () => {
    const { error: logoutError } = await supabase.auth.signOut()

    if (logoutError) {
      setError('Unable to log out. Please try again.')
      return
    }

    navigate('/login', { replace: true })
  }

  const handleDelete = async (event: EventItem) => {
    if (event.status !== 'draft') {
      setError('Only draft events can be deleted.')
      return
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete "${event.title}"? This action cannot be undone.`
    )

    if (!confirmed) return

    setDeletingId(event.id)
    setError('')

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setError('Please log in again.')
        return
      }

      const { data, error: deleteError } = await supabase
        .from('events')
        .delete()
        .eq('id', event.id)
        .eq('created_by', user.id)
        .eq('status', 'draft')
        .select('id')

      if (deleteError) {
        setError(deleteError.message)
      } else if (!data || data.length === 0) {
        setError('The draft could not be deleted. Check your permissions.')
      } else {
        setEvents(current =>
          current.filter(item => item.id !== event.id)
        )
      }
    } catch {
      setError('Something went wrong while deleting the event.')
    } finally {
      setDeletingId(null)
    }
  }

  const pending = events.filter(e => e.status === 'pending').length
  const approved = events.filter(e => e.status === 'approved').length
  const drafts = events.filter(e => e.status === 'draft').length
  const rejected = events.filter(e => e.status === 'rejected').length

  const totalRegistrations = events.reduce(
    (total, event) => total + event.registrationCount,
    0
  )

  return (
    <div className="organizer-page">
      <header className="organizer-header">
        <Link to="/" className="organizer-brand">
          <span className="brand-icon">C</span>
          CampusEvents
        </Link>

        <div className="organizer-header-actions">
          <span>Organizer Portal</span>

          <NotificationBell />

          <button onClick={handleLogout}>Log out</button>
        </div>
      </header>

      <main className="organizer-main">
        <div className="organizer-welcome">
          <div>
            <span className="section-kicker">
              EVENT MANAGEMENT PORTAL
            </span>
            <h1>Make campus moments happen.</h1>
            <p>
              Create events and manage your submissions in one place.
            </p>
          </div>

          <Link
            to="/organizer/create"
            className="create-event-button"
          >
            + Create New Event
          </Link>
        </div>

        <section className="organizer-stats">
          <div>
            <span>TOTAL EVENTS</span>
            <strong>{events.length}</strong>
          </div>

          <div>
            <span>PENDING APPROVAL</span>
            <strong>{pending}</strong>
          </div>

          <div>
            <span>APPROVED EVENTS</span>
            <strong>{approved}</strong>
          </div>

          <div>
            <span>DRAFTS</span>
            <strong>{drafts}</strong>
          </div>

          <div>
            <span>TOTAL REGISTRATIONS</span>
            <strong>{totalRegistrations}</strong>
          </div>
        </section>

        <section className="organizer-events">
          <div className="organizer-section-heading">
            <div>
              <span className="section-kicker">YOUR ACTIVITIES</span>
              <h2>My events</h2>
            </div>

            <span>{events.length} events</span>
          </div>

          {error && (
            <div className="organizer-error">
              {error}
            </div>
          )}

          {loading ? (
            <div className="organizer-empty">
              Loading your events...
            </div>
          ) : events.length === 0 ? (
            <div className="organizer-empty">
              <span className="empty-icon">✳</span>
              <h3>No events created yet</h3>
              <p>Your event submissions will appear here.</p>

              <Link to="/organizer/create">
                Create your first event →
              </Link>
            </div>
          ) : (
            <div className="organizer-event-list">
              {events.map(event => (
                <article
                  className="organizer-event-item"
                  key={event.id}
                >
                  <div>
                    <span className="event-category">
                      {event.category}
                    </span>

                    <h3>{event.title}</h3>
                    <p>{event.venue}</p>

                    <span className="event-date">
                      {new Date(event.starts_at).toLocaleString(
                        'en-IN',
                        {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }
                      )}
                    </span>

                    <p className="event-registration-count">
                      {event.registrationCount} registered students
                    </p>
                  </div>

                  <div className="organizer-event-actions">
                    <span className={`event-status ${event.status}`}>
                      {event.status}
                    </span>

                    <Link
                      to={`/organizer/event/${event.id}/participants`}
                      className="edit-event-button"
                    >
                      Manage Participants ({event.registrationCount})
                    </Link>

                    {['draft', 'rejected'].includes(event.status) && (
                      <Link
                        to={`/organizer/edit/${event.id}`}
                        className="edit-event-button"
                      >
                        Edit event
                      </Link>
                    )}

                    {event.status === 'draft' && (
                      <button
                        type="button"
                        className="delete-event-button"
                        onClick={() => handleDelete(event)}
                        disabled={deletingId === event.id}
                      >
                        {deletingId === event.id
                          ? 'Deleting...'
                          : 'Delete draft'}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {!loading && events.length > 0 && (
          <section className="organizer-events">
            <div className="organizer-section-heading">
              <div>
                <span className="section-kicker">
                  SUBMISSION OVERVIEW
                </span>
                <h2>Event status summary</h2>
              </div>
            </div>

            <div className="organizer-stats">
              <div>
                <span>REJECTED</span>
                <strong>{rejected}</strong>
              </div>

              <div>
                <span>TOTAL STUDENT REGISTRATIONS</span>
                <strong>{totalRegistrations}</strong>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

export default OrganizerDashboard
