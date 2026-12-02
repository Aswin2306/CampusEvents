
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { supabase } from '../lib/supabase'
import './MyRegistrations.css'

interface EventInfo {
  id: string
  title: string
  category: string
  venue: string
  starts_at: string
  ends_at: string
  poster_path: string | null
}

interface Registration {
  id: string
  event_id: string
  qr_token: string
  status: 'registered' | 'cancelled'
  registered_at: string
  attendance_status: string
  events: EventInfo | null
}

type RegistrationFilter =
  | 'all'
  | 'registered'
  | 'upcoming'
  | 'completed'
  | 'cancelled'

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function MyRegistrations() {
  const navigate = useNavigate()

  const [registrations, setRegistrations] = useState<Registration[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState<RegistrationFilter>('all')
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [expandedPassId, setExpandedPassId] = useState<string | null>(null)

  const loadRegistrations = useCallback(async () => {
    setLoading(true)
    setMessage('')

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        navigate('/login', { replace: true })
        return
      }

      const { data, error } = await supabase
        .from('event_registrations')
        .select(`
          id,
          event_id,
          qr_token,
          status,
          registered_at,
          attendance_status,
          events (
            id,
            title,
            category,
            venue,
            starts_at,
            ends_at,
            poster_path
          )
        `)
        .eq('student_id', user.id)
        .order('registered_at', { ascending: false })

      if (error) throw error

      setRegistrations((data || []) as unknown as Registration[])
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : 'Unable to load your registrations.'
      )
      setRegistrations([])
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    loadRegistrations()
  }, [loadRegistrations])

  const cancelRegistration = async (eventId: string) => {
    const confirmed = window.confirm(
      'Are you sure you want to cancel this registration?'
    )

    if (!confirmed) return

    setCancellingId(eventId)
    setMessage('')

    try {
      const { error } = await supabase.rpc(
        'cancel_event_registration',
        { p_event_id: eventId }
      )

      if (error) throw error

      setExpandedPassId(null)
      setMessage('Your registration has been cancelled.')
      await loadRegistrations()
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : 'Unable to cancel your registration.'
      )
    } finally {
      setCancellingId(null)
    }
  }

  const now = new Date()

  const activeRegistrations = registrations.filter(
    item => item.status === 'registered'
  )

  const upcomingCount = activeRegistrations.filter(
    item => item.events && new Date(item.events.starts_at) > now
  ).length

  const completedCount = activeRegistrations.filter(
    item => item.events && new Date(item.events.ends_at) < now
  ).length

  const activeCount = activeRegistrations.length

  const cancelledCount = registrations.filter(
    item => item.status === 'cancelled'
  ).length

  const filteredRegistrations = useMemo(() => {
    return registrations.filter(registration => {
      if (filter === 'all') return true

      if (filter === 'cancelled') {
        return registration.status === 'cancelled'
      }

      if (registration.status !== 'registered' || !registration.events) {
        return false
      }

      const start = new Date(registration.events.starts_at)
      const end = new Date(registration.events.ends_at)
      const currentTime = new Date()

      if (filter === 'registered') return true
      if (filter === 'upcoming') return start > currentTime
      if (filter === 'completed') return end < currentTime

      return false
    })
  }, [registrations, filter])

  const getPosterUrl = (path: string | null) => {
    if (!path) return null

    return supabase.storage
      .from('event-posters')
      .getPublicUrl(path).data.publicUrl
  }

  const togglePass = (registrationId: string) => {
    setExpandedPassId(current =>
      current === registrationId ? null : registrationId
    )
  }

  return (
    <div className="my-registrations-page">
      <header className="registrations-header">
        <div>
          <Link to="/student" className="back-dashboard">
            ← Back to Dashboard
          </Link>
          <h1>My Registrations</h1>
          <p>Manage and track the events you've registered for.</p>
        </div>
      </header>

      <section className="registration-summary">
        <div className="registration-summary-card">
          <span>Total Registrations</span>
          <strong>{registrations.length}</strong>
        </div>

        <div className="registration-summary-card">
          <span>Active Registrations</span>
          <strong>{activeCount}</strong>
        </div>

        <div className="registration-summary-card">
          <span>Upcoming Events</span>
          <strong>{upcomingCount}</strong>
        </div>

        <div className="registration-summary-card">
          <span>Completed Events</span>
          <strong>{completedCount}</strong>
        </div>

        <div className="registration-summary-card">
          <span>Cancelled</span>
          <strong>{cancelledCount}</strong>
        </div>
      </section>

      <section className="registrations-content">
        <div className="registrations-toolbar">
          <h2>Your Events</h2>

          <select
            value={filter}
            onChange={event =>
              setFilter(event.target.value as RegistrationFilter)
            }
            aria-label="Filter registrations"
          >
            <option value="all">All Registrations</option>
            <option value="registered">All Active</option>
            <option value="upcoming">Upcoming</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {message && (
          <div className="registration-message" role="status">
            {message}
          </div>
        )}

        {loading ? (
          <p className="registration-empty">Loading your registrations...</p>
        ) : filteredRegistrations.length === 0 ? (
          <div className="registration-empty">
            <h3>No registrations found</h3>
            <p>
              {filter === 'all'
                ? 'Events you register for will appear here.'
                : `You don't have any ${filter} registrations.`}
            </p>
            <Link to="/student/events" className="browse-events-link">
              Browse Events
            </Link>
          </div>
        ) : (
          <div className="registration-list">
            {filteredRegistrations.map(registration => {
              const event = registration.events
              const eventStarted = event
                ? new Date(event.starts_at).getTime() <= Date.now()
                : true

              const eventCompleted = event
                ? new Date(event.ends_at).getTime() < Date.now()
                : false

              const isCancelled = registration.status === 'cancelled'
              const posterUrl = getPosterUrl(event?.poster_path ?? null)

              const statusLabel = isCancelled
                ? 'Cancelled'
                : eventCompleted
                  ? 'Completed'
                  : 'Registered'

              const showPass =
                expandedPassId === registration.id &&
                registration.status === 'registered'

              return (
                <article
                  className="registration-card"
                  key={registration.id}
                >
                  {posterUrl ? (
                    <img
                      className="registration-poster"
                      src={posterUrl}
                      alt={`${event?.title ?? 'Event'} poster`}
                      loading="lazy"
                    />
                  ) : (
                    <div className="registration-poster-placeholder">
                      ✳
                    </div>
                  )}

                  <div className="registration-card-main">
                    <div className="registration-card-heading">
                      <h3>{event?.title || 'Event unavailable'}</h3>

                      <span
                        className={`registration-status ${
                          isCancelled
                            ? 'cancelled'
                            : eventCompleted
                              ? 'completed'
                              : 'registered'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    {event && (
                      <div className="registration-event-details">
                        <p>Category: {event.category}</p>
                        <p>Venue: {event.venue}</p>
                        <p>Starts: {formatDate(event.starts_at)}</p>
                        <p>Ends: {formatDate(event.ends_at)}</p>
                      </div>
                    )}

                    <p className="attendance-detail">
                      Attendance:{' '}
                      {(registration.attendance_status || 'not_marked')
                        .replace('_', ' ')}
                    </p>

                    <p className="registered-date">
                      Registered on: {formatDate(registration.registered_at)}
                    </p>

                    {event && (
                      <Link
                        to={`/student/events/${event.id}`}
                        className="view-registration-event"
                      >
                        View Event Details →
                      </Link>
                    )}

                    {registration.status === 'registered' && (
                      <div className="registration-pass-actions">
                        <button
                          type="button"
                          className="view-event-pass-button"
                          onClick={() => togglePass(registration.id)}
                          disabled={!registration.qr_token}
                        >
                          {showPass ? 'Hide Event Pass' : 'View Event Pass'}
                        </button>
                      </div>
                    )}

                    {showPass && registration.qr_token && event && (
                      <div className="event-qr-pass">
                        <span className="event-qr-kicker">
                          CAMPUSEVENTS DIGITAL PASS
                        </span>

                        <h4>{event.title}</h4>

                        <p>{formatDate(event.starts_at)}</p>
                        <p>{event.venue}</p>

                        <div className="event-qr-code">
                          <QRCodeSVG
                            value={registration.qr_token}
                            size={200}
                            level="H"
                            includeMargin
                            title={`QR pass for ${event.title}`}
                          />
                        </div>

                        <strong className="event-qr-status">
                          {registration.attendance_status === 'present'
                            ? 'Attendance already verified'
                            : 'Show this QR code at the event entrance'}
                        </strong>

                        <p className="event-qr-note">
                          This pass belongs to your registration. Do not share
                          it with anyone else.
                        </p>
                      </div>
                    )}
                  </div>

                  {registration.status === 'registered' && !eventStarted && (
                    <button
                      className="cancel-registration-button"
                      onClick={() =>
                        cancelRegistration(registration.event_id)
                      }
                      disabled={
                        cancellingId === registration.event_id
                      }
                    >
                      {cancellingId === registration.event_id
                        ? 'Cancelling...'
                        : 'Cancel Registration'}
                    </button>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

export default MyRegistrations
