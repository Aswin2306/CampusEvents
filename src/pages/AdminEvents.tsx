
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AdminSidebar from '../components/AdminSidebar.tsx'
import './AdminEvents.css'
import NotificationBell from '../components/NotificationBell'

type EventStatus =
  | 'draft'
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'cancelled'

interface AdminEvent {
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
  status: EventStatus
  rejection_reason: string | null
  cancellation_reason: string | null
  created_at: string
  created_by: string
  organizer_name: string
}

function AdminEvents() {
  const navigate = useNavigate()

  const [events, setEvents] = useState<AdminEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedEvent, setSelectedEvent] = useState<AdminEvent | null>(null)
  const [cancellingEventId, setCancellingEventId] = useState<string | null>(null)
  const [cancellationReason, setCancellationReason] = useState('')
  const [actionId, setActionId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const loadEvents = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser()

      if (authError || !user) {
        navigate('/login', { replace: true })
        return
      }

      const { data, error: eventsError } =
        await supabase.rpc('get_admin_events')

      if (eventsError) throw eventsError

      setEvents((data || []) as AdminEvent[])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load platform events.'
      )
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    loadEvents()
  }, [loadEvents])

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase()

    return events.filter(event => {
      const matchesSearch =
        !query ||
        event.title.toLowerCase().includes(query) ||
        event.venue.toLowerCase().includes(query) ||
        event.organizer_name.toLowerCase().includes(query)

      const matchesStatus =
        statusFilter === 'all' || event.status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [events, search, statusFilter])

  const statusCounts = {
    all: events.length,
    draft: events.filter(event => event.status === 'draft').length,
    pending: events.filter(event => event.status === 'pending').length,
    approved: events.filter(event => event.status === 'approved').length,
    rejected: events.filter(event => event.status === 'rejected').length,
    cancelled: events.filter(event => event.status === 'cancelled').length,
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

  const handleCancelEvent = async () => {
    if (!cancellingEventId) return

    const reason = cancellationReason.trim()

    if (reason.length < 10) {
      setError('Please provide a cancellation reason of at least 10 characters.')
      return
    }

    if (reason.length > 1000) {
      setError('The cancellation reason cannot exceed 1000 characters.')
      return
    }

    setActionId(cancellingEventId)
    setError('')
    setMessage('')

    try {
      const { error: cancelError } = await supabase.rpc(
        'admin_cancel_event',
        {
          p_event_id: cancellingEventId,
          p_reason: reason,
        }
      )

      if (cancelError) throw cancelError

      setMessage('Event cancelled successfully.')
      setCancellingEventId(null)
      setCancellationReason('')
      setSelectedEvent(null)

      await loadEvents()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to cancel this event.'
      )
    } finally {
      setActionId(null)
    }
  }

  return (
    <div className="admin-events-layout">
      <AdminSidebar activePage="events" />

      <main className="admin-events-main">
        <header className="admin-events-header">
  <div>
    <span>PLATFORM ADMINISTRATION</span>
    <h1>Event Management</h1>
    <p>Monitor and manage all events submitted to CampusEvents.</p>
  </div>

  <div className="admin-events-header-actions">
    <NotificationBell />

    <Link to="/admin" className="admin-events-back">
      ← Dashboard
    </Link>
  </div>
</header>

        <section className="admin-events-summary">
          {(
            [
              ['all', 'All Events'],
              ['draft', 'Drafts'],
              ['pending', 'Pending'],
              ['approved', 'Approved'],
              ['rejected', 'Rejected'],
              ['cancelled', 'Cancelled'],
            ] as const
          ).map(([key, label]) => (
            <button
              type="button"
              key={key}
              className={`admin-event-summary-card ${
                statusFilter === key ? 'selected' : ''
              }`}
              onClick={() => setStatusFilter(key)}
            >
              <span>{label}</span>
              <strong>{loading ? '—' : statusCounts[key]}</strong>
            </button>
          ))}
        </section>

        {message && (
          <div className="admin-events-message success">{message}</div>
        )}

        {error && (
          <div className="admin-events-message error">{error}</div>
        )}

        <section className="admin-events-panel">
          <div className="admin-events-panel-heading">
            <div>
              <span>EVENT DIRECTORY</span>
              <h2>All platform events</h2>
            </div>

            <button
              type="button"
              onClick={loadEvents}
              disabled={loading || actionId !== null}
            >
              ↻ Refresh
            </button>
          </div>

          <div className="admin-events-filters">
            <input
              type="search"
              placeholder="Search by event, venue or organizer..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />

            <select
              value={statusFilter}
              onChange={event => setStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="draft">Draft</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {loading ? (
            <div className="admin-events-empty">Loading events...</div>
          ) : filteredEvents.length === 0 ? (
            <div className="admin-events-empty">
              <h3>No events found</h3>
              <p>Try another search or status filter.</p>
            </div>
          ) : (
            <div className="admin-events-list">
              {filteredEvents.map(event => {
                const posterUrl = getPosterUrl(event.poster_path)

                return (
                  <article className="admin-event-card" key={event.id}>
                    {posterUrl ? (
                      <img
                        src={posterUrl}
                        alt={`${event.title} poster`}
                        className="admin-event-poster"
                        loading="lazy"
                      />
                    ) : (
                      <div className="admin-event-poster-placeholder">✳</div>
                    )}

                    <div className="admin-event-content">
                      <div className="admin-event-top">
                        <span className="admin-event-category">
                          {event.category}
                        </span>

                        <span className={`admin-event-status ${event.status}`}>
                          {event.status}
                        </span>
                      </div>

                      <h3>{event.title}</h3>

                      <p className="admin-event-description">
                        {event.description}
                      </p>

                      <div className="admin-event-meta">
                        <span>📍 {event.venue}</span>
                        <span>📅 {formatDate(event.starts_at)}</span>
                        <span>Organizer: {event.organizer_name}</span>
                      </div>

                      <div className="admin-event-actions">
                        <button
                          type="button"
                          className="admin-event-view-button"
                          onClick={() => setSelectedEvent(event)}
                        >
                          View details
                        </button>

                        {event.status !== 'cancelled' && (
                          <button
                            type="button"
                            className="admin-event-cancel-button"
                            onClick={() => {
                              setCancellingEventId(event.id)
                              setCancellationReason('')
                              setError('')
                              setMessage('')
                            }}
                            disabled={actionId === event.id}
                          >
                            Cancel event
                          </button>
                        )}
                      </div>

                      {cancellingEventId === event.id && (
                        <div className="admin-event-cancellation-form">
                          <label htmlFor={`cancel-${event.id}`}>
                            Reason for cancellation
                          </label>

                          <textarea
                            id={`cancel-${event.id}`}
                            value={cancellationReason}
                            onChange={event =>
                              setCancellationReason(event.target.value)
                            }
                            placeholder="Explain why this event is being cancelled..."
                            rows={3}
                            maxLength={1000}
                          />

                          <div className="admin-event-cancellation-actions">
                            <button
                              type="button"
                              onClick={handleCancelEvent}
                              disabled={actionId === event.id}
                            >
                              {actionId === event.id
                                ? 'Cancelling...'
                                : 'Confirm cancellation'}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setCancellingEventId(null)
                                setCancellationReason('')
                                setError('')
                              }}
                              disabled={actionId === event.id}
                            >
                              Keep event
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          <p className="admin-events-count">
            Showing {filteredEvents.length} of {events.length} events
          </p>
        </section>

        {selectedEvent && (
          <div
            className="admin-event-modal-backdrop"
            onClick={() => setSelectedEvent(null)}
            role="presentation"
          >
            <section
              className="admin-event-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="admin-event-modal-title"
              onClick={event => event.stopPropagation()}
            >
              <button
                type="button"
                className="admin-event-modal-close"
                onClick={() => setSelectedEvent(null)}
                aria-label="Close event details"
              >
                ×
              </button>

              <span className="admin-event-category">
                {selectedEvent.category}
              </span>

              <h2 id="admin-event-modal-title">{selectedEvent.title}</h2>
              <p>{selectedEvent.description}</p>

              <div className="admin-event-modal-details">
                <p><strong>Status:</strong> {selectedEvent.status}</p>
                <p><strong>Venue:</strong> {selectedEvent.venue}</p>
                <p><strong>Starts:</strong> {formatDate(selectedEvent.starts_at)}</p>
                <p><strong>Ends:</strong> {formatDate(selectedEvent.ends_at)}</p>
                <p><strong>Organizer:</strong> {selectedEvent.organizer_name}</p>
                <p><strong>Capacity:</strong> {selectedEvent.capacity ?? 'No limit'}</p>

                <p>
                  <strong>Registration deadline:</strong>{' '}
                  {selectedEvent.registration_deadline
                    ? formatDate(selectedEvent.registration_deadline)
                    : 'Not specified'}
                </p>

                {selectedEvent.rejection_reason && (
                  <p>
                    <strong>Rejection reason:</strong> {selectedEvent.rejection_reason}
                  </p>
                )}

                {selectedEvent.cancellation_reason && (
                  <p>
                    <strong>Cancellation reason:</strong> {selectedEvent.cancellation_reason}
                  </p>
                )}
              </div>

              <button
                type="button"
                className="admin-event-modal-done"
                onClick={() => setSelectedEvent(null)}
              >
                Close details
              </button>
            </section>
          </div>
        )}

        <footer className="admin-events-footer">
          CampusEvents · Administrator Workspace
        </footer>
      </main>
    </div>
  )
}

export default AdminEvents
