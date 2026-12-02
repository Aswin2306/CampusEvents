
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import './StudentEvents.css'

interface EventItem {
  id: string
  title: string
  description: string
  category: string
  venue: string
  starts_at: string
  ends_at: string
  registration_deadline: string | null
  capacity: number | null
  poster_path: string | null
}

interface Registration {
  id: string
  event_id: string
  status: 'registered' | 'cancelled'
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function StudentEvents() {
  const navigate = useNavigate()

  const [events, setEvents] = useState<EventItem[]>([])
  const [registrations, setRegistrations] = useState<Registration[]>([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [loading, setLoading] = useState(true)
  const [busyEventId, setBusyEventId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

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
            'id, title, description, category, venue, starts_at, ends_at, registration_deadline, capacity, poster_path'
          )
          .eq('status', 'approved')
          .order('starts_at', { ascending: true }),

        supabase
          .from('event_registrations')
          .select('id, event_id, status')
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
          : 'Unable to load events. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    loadEvents()
  }, [loadEvents])

  const registrationMap = useMemo(() => {
    const map: Record<string, Registration> = {}

    registrations.forEach(registration => {
      map[registration.event_id] = registration
    })

    return map
  }, [registrations])

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(events.map(event => event.category)))],
    [events]
  )

  const filteredEvents = useMemo(() => {
    const searchText = search.trim().toLowerCase()

    return events.filter(event => {
      const matchesCategory =
        category === 'All' || event.category === category

      const matchesSearch =
        !searchText ||
        event.title.toLowerCase().includes(searchText) ||
        event.description.toLowerCase().includes(searchText) ||
        event.venue.toLowerCase().includes(searchText)

      return matchesCategory && matchesSearch
    })
  }, [events, search, category])

  const activeRegistrations = registrations.filter(
    registration => registration.status === 'registered'
  ).length

  const handleRegister = async (eventId: string) => {
    setBusyEventId(eventId)
    setError('')
    setMessage('')

    try {
      const { error: registrationError } = await supabase.rpc(
        'register_for_event',
        { p_event_id: eventId }
      )

      if (registrationError) throw registrationError

      setMessage('You are successfully registered for this event.')
      await loadEvents()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Registration failed. Please try again.'
      )
    } finally {
      setBusyEventId(null)
    }
  }

  const handleCancel = async (eventId: string) => {
    const confirmed = window.confirm(
      'Are you sure you want to cancel your registration for this event?'
    )

    if (!confirmed) return

    setBusyEventId(eventId)
    setError('')
    setMessage('')

    try {
      const { error: cancelError } = await supabase.rpc(
        'cancel_event_registration',
        { p_event_id: eventId }
      )

      if (cancelError) throw cancelError

      setMessage('Your event registration has been cancelled.')
      await loadEvents()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to cancel your registration.'
      )
    } finally {
      setBusyEventId(null)
    }
  }

  const handleLogout = async () => {
    const { error: logoutError } = await supabase.auth.signOut()

    if (logoutError) {
      setError(logoutError.message)
      return
    }

    navigate('/login', { replace: true })
  }

  return (
    <div className="student-events-page">
      <header className="student-events-header">
        <Link to="/student" className="student-events-brand">
          <span className="student-events-brand-icon">C</span>
          CampusEvents
        </Link>

        <nav className="student-events-nav">
          <Link to="/student">Dashboard</Link>
          <span className="student-events-nav-active">Find Events</span>
          <button type="button" onClick={handleLogout}>
            Log out
          </button>
        </nav>
      </header>

      <main className="student-events-main">
        <section className="student-events-hero">
          <span className="student-events-kicker">
            YOUR CAMPUS. YOUR EXPERIENCES.
          </span>

          <h1>Discover what's happening.</h1>

          <p>
            Explore approved college events, find something you love,
            and reserve your place.
          </p>

          <div className="student-events-summary">
            <div>
              <strong>{events.length}</strong>
              <span>Approved events</span>
            </div>

            <div>
              <strong>{activeRegistrations}</strong>
              <span>My registrations</span>
            </div>
          </div>
        </section>

        <section className="student-events-content">
          <div className="student-events-heading">
            <div>
              <span className="student-events-kicker">EXPLORE CAMPUS</span>
              <h2>Upcoming events</h2>
            </div>
          </div>

          <div className="student-events-filters">
            <input
              type="search"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search events, descriptions or venues..."
              aria-label="Search events"
            />

            <select
              value={category}
              onChange={event => setCategory(event.target.value)}
              aria-label="Filter by category"
            >
              {categories.map(item => (
                <option key={item} value={item}>
                  {item === 'All' ? 'All categories' : item}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div className="student-events-alert student-events-alert-error">
              {error}
            </div>
          )}

          {message && (
            <div className="student-events-alert student-events-alert-success">
              {message}
            </div>
          )}

          {loading ? (
            <div className="student-events-empty">
              Loading approved events...
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="student-events-empty">
              <span className="student-events-empty-icon">✳</span>
              <h3>No events found</h3>
              <p>
                {events.length === 0
                  ? 'There are no approved events available right now. Check again later.'
                  : 'Try changing your search or category filter.'}
              </p>
            </div>
          ) : (
            <div className="student-events-grid">
              {filteredEvents.map(event => {
                const registration = registrationMap[event.id]
                const isRegistered = registration?.status === 'registered'
                const isBusy = busyEventId === event.id

                const deadlinePassed =
                  event.registration_deadline !== null &&
                  new Date(event.registration_deadline).getTime() <= Date.now()

                const eventStarted =
                  new Date(event.starts_at).getTime() <= Date.now()

                const canRegister =
                  !isRegistered && !deadlinePassed && !eventStarted

                const posterUrl = event.poster_path
                  ? supabase.storage
                      .from('event-posters')
                      .getPublicUrl(event.poster_path).data.publicUrl
                  : null

                return (
                  <article className="student-event-card" key={event.id}>
                    {posterUrl && (
                      <Link
                        to={`/student/events/${event.id}`}
                        aria-label={`View details for ${event.title}`}
                        style={{ display: 'block' }}
                      >
                        <img
                          src={posterUrl}
                          alt={`${event.title} poster`}
                          loading="lazy"
                          style={{
                            display: 'block',
                            width: '100%',
                            height: '190px',
                            objectFit: 'cover',
                            borderRadius: '10px',
                            marginBottom: '16px',
                          }}
                        />
                      </Link>
                    )}

                    <div className="student-event-card-top">
                      <span className="student-event-category">
                        {event.category}
                      </span>

                      {isRegistered && (
                        <span className="student-event-registered">
                          Registered
                        </span>
                      )}
                    </div>

                    <h3>
                      <Link
                        to={`/student/events/${event.id}`}
                        style={{
                          color: 'inherit',
                          textDecoration: 'none',
                        }}
                      >
                        {event.title}
                      </Link>
                    </h3>

                    <p className="student-event-description">
                      {event.description}
                    </p>

                    <div className="student-event-details">
                      <div>
                        <span>VENUE</span>
                        <strong>{event.venue}</strong>
                      </div>

                      <div>
                        <span>STARTS</span>
                        <strong>{formatDate(event.starts_at)}</strong>
                      </div>

                      <div>
                        <span>ENDS</span>
                        <strong>{formatDate(event.ends_at)}</strong>
                      </div>

                      <div>
                        <span>CAPACITY</span>
                        <strong>
                          {event.capacity === null
                            ? 'No limit specified'
                            : `${event.capacity} participants`}
                        </strong>
                      </div>

                      {event.registration_deadline && (
                        <div>
                          <span>REGISTRATION DEADLINE</span>
                          <strong>
                            {formatDate(event.registration_deadline)}
                          </strong>
                        </div>
                      )}
                    </div>

                    <div className="student-event-card-actions">
                      <Link
                        to={`/student/events/${event.id}`}
                        style={{
                          display: 'inline-block',
                          marginRight: '12px',
                          color: '#3157c8',
                          fontWeight: 600,
                          textDecoration: 'none',
                        }}
                      >
                        View details →
                      </Link>

                      {isRegistered ? (
                        <button
                          type="button"
                          className="student-event-cancel"
                          onClick={() => handleCancel(event.id)}
                          disabled={isBusy || eventStarted}
                        >
                          {isBusy
                            ? 'Please wait...'
                            : eventStarted
                              ? 'Event started'
                              : 'Cancel registration'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="student-event-register"
                          onClick={() => handleRegister(event.id)}
                          disabled={isBusy || !canRegister}
                        >
                          {isBusy
                            ? 'Registering...'
                            : eventStarted
                              ? 'Event started'
                              : deadlinePassed
                                ? 'Registration closed'
                                : 'Register now →'}
                        </button>
                      )}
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

export default StudentEvents
