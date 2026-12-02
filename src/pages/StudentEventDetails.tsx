
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import './StudentEventDetails.css'

interface CampusEvent {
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
  status: string
}

function StudentEventDetails() {
  const { id } = useParams<{ id: string }>()

  const [event, setEvent] = useState<CampusEvent | null>(null)
  const [registered, setRegistered] = useState(false)
  const [registeredCount, setRegisteredCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const loadEvent = useCallback(async () => {
    if (!id) {
      setError('Invalid event link.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const { data: eventData, error: eventError } = await supabase
        .from('events')
        .select(
          'id, title, description, category, venue, starts_at, ends_at, registration_deadline, capacity, poster_path, status'
        )
        .eq('id', id)
        .eq('status', 'approved')
        .single()

      if (eventError || !eventData) {
        setError('This event is unavailable or has not been approved.')
        setEvent(null)
        return
      }

      setEvent(eventData as CampusEvent)

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        setError('Please log in to view event registration details.')
        return
      }

      const [registrationResult, countResult] = await Promise.all([
        supabase
          .from('event_registrations')
          .select('id')
          .eq('event_id', id)
          .eq('student_id', user.id)
          .eq('status', 'registered')
          .maybeSingle(),

        supabase.rpc('get_event_registration_count', {
          p_event_id: id,
        }),
      ])

      if (registrationResult.error) throw registrationResult.error
      if (countResult.error) throw countResult.error

      setRegistered(Boolean(registrationResult.data))
      setRegisteredCount(countResult.data ?? 0)
    } catch (err) {
      console.error('Unable to load event:', err)
      setError('Unable to load this event. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadEvent()
  }, [loadEvent])

  const handleRegistration = async () => {
    if (!event || processing) return

    setProcessing(true)
    setMessage('')
    setError('')

    try {
      const { error: rpcError } = await supabase.rpc('register_for_event', {
        p_event_id: event.id,
      })

      if (rpcError) throw rpcError

      setMessage('You have successfully registered for this event.')
      await loadEvent()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Registration failed. Please try again.'
      )
    } finally {
      setProcessing(false)
    }
  }

  const handleCancellation = async () => {
    if (!event || processing) return

    const confirmed = window.confirm(
      'Are you sure you want to cancel your registration?'
    )

    if (!confirmed) return

    setProcessing(true)
    setMessage('')
    setError('')

    try {
      const { error: rpcError } = await supabase.rpc(
        'cancel_event_registration',
        { p_event_id: event.id }
      )

      if (rpcError) throw rpcError

      setMessage('Your registration has been cancelled.')
      await loadEvent()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Cancellation failed. Please try again.'
      )
    } finally {
      setProcessing(false)
    }
  }

  if (loading) {
    return <div className="event-details-state">Loading event details...</div>
  }

  if (error && !event) {
    return (
      <main className="event-details-page">
        <p className="event-details-error">{error}</p>
        <Link to="/student/events" className="event-back-link">
          Back to events
        </Link>
      </main>
    )
  }

  if (!event) return null

  const now = new Date()
  const startsAt = new Date(event.starts_at)
  const deadline = event.registration_deadline
    ? new Date(event.registration_deadline)
    : null

  const registrationClosed =
    startsAt <= now || (deadline !== null && deadline <= now)

  const isFull =
    event.capacity !== null && registeredCount >= event.capacity

  const posterUrl = event.poster_path
    ? supabase.storage.from('event-posters').getPublicUrl(event.poster_path)
        .data.publicUrl
    : null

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

  return (
    <main className="event-details-page">
      <div className="event-details-container">
        <Link to="/student/events" className="event-back-link">
          ← Back to events
        </Link>

        {posterUrl && (
          <div className="event-details-poster">
            <img src={posterUrl} alt={`${event.title} poster`} />
          </div>
        )}

        <div className="event-details-content">
          <span className="event-category">{event.category}</span>
          <h1>{event.title}</h1>

          <section className="event-info-grid">
            <div className="event-info-card">
              <span>Date</span>
              <strong>{formatDate(event.starts_at)}</strong>
            </div>

            <div className="event-info-card">
              <span>Time</span>
              <strong>
                {formatTime(event.starts_at)} – {formatTime(event.ends_at)}
              </strong>
            </div>

            <div className="event-info-card">
              <span>Venue</span>
              <strong>{event.venue}</strong>
            </div>

            <div className="event-info-card">
              <span>Registrations</span>
              <strong>
                {registeredCount}
                {event.capacity !== null ? ` / ${event.capacity}` : ''}
              </strong>
            </div>

            {event.capacity !== null && (
              <div className="event-info-card">
                <span>Available seats</span>
                <strong>{Math.max(0, event.capacity - registeredCount)}</strong>
              </div>
            )}
          </section>

          <section className="event-description-section">
            <h2>About this event</h2>
            <p>{event.description}</p>
          </section>

          <section className="event-registration-section">
            <h2>Registration</h2>

            <p>
              {deadline
                ? `Registration deadline: ${formatDate(event.registration_deadline!)} at ${formatTime(event.registration_deadline!)}`
                : 'Registration deadline: Not specified'}
            </p>

            {message && <p className="event-success">{message}</p>}
            {error && <p className="event-details-error">{error}</p>}

            {registered ? (
              <div>
                <p className="event-registered-label">
                  You are registered for this event.
                </p>
                <button
                  className="event-cancel-button"
                  onClick={handleCancellation}
                  disabled={processing || registrationClosed}
                >
                  {processing ? 'Please wait...' : 'Cancel registration'}
                </button>
              </div>
            ) : registrationClosed ? (
              <p className="event-closed-label">Registration is closed.</p>
            ) : isFull ? (
              <p className="event-closed-label">
                This event has reached its participant limit.
              </p>
            ) : (
              <button
                className="event-register-button"
                onClick={handleRegistration}
                disabled={processing}
              >
                {processing ? 'Registering...' : 'Register for event'}
              </button>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}

export default StudentEventDetails
