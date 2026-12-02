
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import NotificationBell from '../components/NotificationBell'
import './FacultyDashboard.css'

interface PendingEvent {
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
  created_at: string
}

function FacultyDashboard() {
  const navigate = useNavigate()

  const [events, setEvents] = useState<PendingEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [actionId, setActionId] = useState<string | null>(null)
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const loadPendingEvents = useCallback(async () => {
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

      const { data, error: eventsError } = await supabase
        .from('events')
        .select(`
          id,
          title,
          description,
          category,
          venue,
          starts_at,
          ends_at,
          registration_deadline,
          capacity,
          poster_path,
          created_at
        `)
        .eq('status', 'pending')
        .order('created_at', { ascending: true })

      if (eventsError) throw eventsError

      setEvents(data || [])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load pending event submissions.'
      )
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    loadPendingEvents()
  }, [loadPendingEvents])

  const updateEventStatus = async (
    eventId: string,
    status: 'approved' | 'rejected',
    reason?: string
  ) => {
    setActionId(eventId)
    setMessage('')
    setError('')

    try {
      const { error: reviewError } = await supabase.rpc('review_event', {
        p_event_id: eventId,
        p_decision: status,
        p_rejection_reason: reason ?? null,
      })

      if (reviewError) throw reviewError

      setEvents(current => current.filter(event => event.id !== eventId))
      setRejectingId(null)
      setRejectionReason('')
      setMessage(
        status === 'approved'
          ? 'Event approved successfully.'
          : 'Event rejected. The reason has been saved.'
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to review this event.'
      )
    } finally {
      setActionId(null)
    }
  }

  const handleReject = (eventId: string) => {
    const reason = rejectionReason.trim()

    if (!reason) {
      setError('Please provide a reason before rejecting this event.')
      return
    }

    if (reason.length < 10) {
      setError('Please provide a more detailed rejection reason.')
      return
    }

    if (reason.length > 1000) {
      setError('The rejection reason cannot exceed 1000 characters.')
      return
    }

    updateEventStatus(eventId, 'rejected', reason)
  }

  const formatDate = (value: string) =>
    new Date(value).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })

  const getPosterUrl = (path: string | null) => {
    if (!path) return null

    return supabase.storage
      .from('event-posters')
      .getPublicUrl(path).data.publicUrl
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
    <div className="faculty-page">
      <aside className="faculty-sidebar">
        <Link to="/" className="faculty-brand">
          <span className="faculty-brand-icon">C</span>
          CampusEvents
        </Link>

        <span className="faculty-menu-label">FACULTY PORTAL</span>

        <div className="faculty-menu-item active">
          <span>▤</span>
          Event Approvals
        </div>

        <div className="faculty-sidebar-bottom">
          <span>Faculty Account</span>
          <button type="button" onClick={handleLogout}>
            ↪ Log out
          </button>
        </div>
      </aside>

      <main className="faculty-main">
        <header className="faculty-topbar">
          <div>
            <span>FACULTY WORKSPACE</span>
            <h1>Event Approvals</h1>
            <p>Review and manage event submissions from organizers.</p>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
            }}
          >
            <NotificationBell />
            <div className="faculty-avatar">F</div>
          </div>
        </header>

        <section className="faculty-welcome">
          <div>
            <span>REVIEW QUEUE</span>
            <h2>Pending submissions</h2>
            <p>
              Check the event details carefully before approving or rejecting
              a submission.
            </p>
          </div>

          <div className="faculty-pending-count">
            <strong>{events.length}</strong>
            <span>Awaiting review</span>
          </div>
        </section>

        {message && (
          <div className="faculty-message success">{message}</div>
        )}

        {error && (
          <div className="faculty-message error">{error}</div>
        )}

        <section className="faculty-submissions">
          {loading ? (
            <div className="faculty-empty">Loading submissions...</div>
          ) : events.length === 0 ? (
            <div className="faculty-empty">
              <div className="faculty-empty-icon">✓</div>
              <h3>All caught up!</h3>
              <p>There are no event submissions waiting for review.</p>
            </div>
          ) : (
            <div className="faculty-event-list">
              {events.map(event => {
                const posterUrl = getPosterUrl(event.poster_path)
                const isBusy = actionId === event.id
                const isRejecting = rejectingId === event.id

                return (
                  <article className="faculty-event-card" key={event.id}>
                    {posterUrl ? (
                      <img
                        className="faculty-event-poster"
                        src={posterUrl}
                        alt={`${event.title} poster`}
                        loading="lazy"
                      />
                    ) : (
                      <div className="faculty-poster-placeholder">
                        ✳
                      </div>
                    )}

                    <div className="faculty-event-content">
                      <div className="faculty-event-heading">
                        <span className="faculty-category">
                          {event.category}
                        </span>
                        <span className="faculty-pending-badge">
                          Pending review
                        </span>
                      </div>

                      <h3>{event.title}</h3>
                      <p className="faculty-event-description">
                        {event.description}
                      </p>

                      <div className="faculty-event-details">
                        <p><strong>Venue:</strong> {event.venue}</p>
                        <p><strong>Starts:</strong> {formatDate(event.starts_at)}</p>
                        <p><strong>Ends:</strong> {formatDate(event.ends_at)}</p>
                        <p>
                          <strong>Registration deadline:</strong>{' '}
                          {event.registration_deadline
                            ? formatDate(event.registration_deadline)
                            : 'Not specified'}
                        </p>
                        <p>
                          <strong>Capacity:</strong>{' '}
                          {event.capacity ?? 'No limit specified'}
                        </p>
                        <p>
                          <strong>Submitted:</strong>{' '}
                          {formatDate(event.created_at)}
                        </p>
                      </div>

                      {isRejecting && (
                        <div className="faculty-rejection-form">
                          <label htmlFor={`reason-${event.id}`}>
                            Reason for rejection
                          </label>
                          <textarea
                            id={`reason-${event.id}`}
                            value={rejectionReason}
                            onChange={event =>
                              setRejectionReason(event.target.value)
                            }
                            placeholder="Explain what needs to be corrected..."
                            rows={3}
                            maxLength={1000}
                          />
                          <span>
                            {rejectionReason.length}/1000 characters
                          </span>

                          <div className="faculty-rejection-actions">
                            <button
                              type="button"
                              className="faculty-confirm-reject"
                              onClick={() => handleReject(event.id)}
                              disabled={isBusy}
                            >
                              {isBusy ? 'Submitting...' : 'Confirm rejection'}
                            </button>
                            <button
                              type="button"
                              className="faculty-cancel-reject"
                              onClick={() => {
                                setRejectingId(null)
                                setRejectionReason('')
                                setError('')
                              }}
                              disabled={isBusy}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {!isRejecting && (
                        <div className="faculty-event-actions">
                          <button
                            type="button"
                            className="faculty-approve-button"
                            onClick={() =>
                              updateEventStatus(event.id, 'approved')
                            }
                            disabled={isBusy}
                          >
                            {isBusy ? 'Please wait...' : '✓ Approve Event'}
                          </button>

                          <button
                            type="button"
                            className="faculty-reject-button"
                            onClick={() => {
                              setRejectingId(event.id)
                              setRejectionReason('')
                              setError('')
                            }}
                            disabled={isBusy}
                          >
                            Reject Event
                          </button>
                        </div>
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

export default FacultyDashboard
