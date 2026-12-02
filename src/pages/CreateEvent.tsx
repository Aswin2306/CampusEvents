
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import './OrganizerDashboard.css'
import './CreateEvent.css'

const MAX_POSTER_SIZE = 5 * 1024 * 1024
const ALLOWED_POSTER_TYPES = ['image/jpeg', 'image/png', 'image/webp']

interface EventFormData {
  title: string
  description: string
  category: string
  venue: string
  starts_at: string
  ends_at: string
  registration_deadline: string | null
  capacity: number | null
}

function toLocalDateTime(value: string) {
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

function CreateEvent() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditing = Boolean(id)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('Technical')
  const [venue, setVenue] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [deadline, setDeadline] = useState('')
  const [capacity, setCapacity] = useState('')
  const [eventStatus, setEventStatus] = useState('')
  const [existingPosterPath, setExistingPosterPath] = useState<string | null>(null)
  const [posterFile, setPosterFile] = useState<File | null>(null)
  const [posterPreview, setPosterPreview] = useState('')
  const [removePoster, setRemovePoster] = useState(false)
  const [loading, setLoading] = useState(false)
  const [pageLoading, setPageLoading] = useState(isEditing)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!posterFile) {
      setPosterPreview('')
      return
    }

    const previewUrl = URL.createObjectURL(posterFile)
    setPosterPreview(previewUrl)

    return () => URL.revokeObjectURL(previewUrl)
  }, [posterFile])

  useEffect(() => {
    if (!id) return

    let active = true

    const loadEvent = async () => {
      setPageLoading(true)
      setError('')

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError || !user) {
          throw new Error('Please log in again.')
        }

        const { data, error: queryError } = await supabase
          .from('events')
          .select('*')
          .eq('id', id)
          .eq('created_by', user.id)
          .single()

        if (queryError) throw queryError

        if (!['draft', 'rejected'].includes(data.status)) {
          throw new Error('Only draft or rejected events can be edited.')
        }

        if (!active) return

        setTitle(data.title)
        setDescription(data.description)
        setCategory(data.category)
        setVenue(data.venue)
        setStartsAt(toLocalDateTime(data.starts_at))
        setEndsAt(toLocalDateTime(data.ends_at))
        setDeadline(
          data.registration_deadline
            ? toLocalDateTime(data.registration_deadline)
            : ''
        )
        setCapacity(data.capacity !== null ? String(data.capacity) : '')
        setEventStatus(data.status)
        setExistingPosterPath(data.poster_path || null)
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load event details.'
          )
        }
      } finally {
        if (active) setPageLoading(false)
      }
    }

    loadEvent()

    return () => {
      active = false
    }
  }, [id])

  const handlePosterChange = (file: File | null) => {
    setError('')
    setRemovePoster(false)

    if (!file) {
      setPosterFile(null)
      return
    }

    if (!ALLOWED_POSTER_TYPES.includes(file.type)) {
      setError('Please select a JPEG, PNG or WebP image.')
      return
    }

    if (file.size > MAX_POSTER_SIZE) {
      setError('Poster size must not exceed 5 MB.')
      return
    }

    setPosterFile(file)
  }

  const uploadPoster = async (
    file: File,
    userId: string,
    eventId: string
  ) => {
    const extensionByType: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    }

    const extension = extensionByType[file.type]

    if (!extension) {
      throw new Error('Unsupported poster image format.')
    }

    const filePath = `${userId}/${eventId}/${crypto.randomUUID()}.${extension}`

    const { error: uploadError } = await supabase.storage
      .from('event-posters')
      .upload(filePath, file, {
        contentType: file.type,
        cacheControl: '3600',
        upsert: false,
      })

    if (uploadError) throw uploadError

    return filePath
  }

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault()
    setError('')

    const startDate = new Date(startsAt)
    const endDate = new Date(endsAt)
    const registrationDeadline = deadline ? new Date(deadline) : null

    if (
      !startsAt ||
      !endsAt ||
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime())
    ) {
      setError('Please enter valid event dates and times.')
      return
    }

    if (endDate <= startDate) {
      setError('Event end time must be after its start time.')
      return
    }

    if (
      registrationDeadline &&
      (
        Number.isNaN(registrationDeadline.getTime()) ||
        registrationDeadline >= startDate
      )
    ) {
      setError('Registration deadline must be before the event starts.')
      return
    }

    if (
      capacity &&
      (!Number.isInteger(Number(capacity)) || Number(capacity) < 1)
    ) {
      setError('Participant capacity must be a positive whole number.')
      return
    }

    setLoading(true)

    let uploadedPosterPath: string | null = null
    let createdDraftId: string | null = null

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        throw new Error('Please log in again.')
      }

      const eventData: EventFormData = {
        title: title.trim(),
        description: description.trim(),
        category,
        venue: venue.trim(),
        starts_at: startDate.toISOString(),
        ends_at: endDate.toISOString(),
        registration_deadline: registrationDeadline
          ? registrationDeadline.toISOString()
          : null,
        capacity: capacity ? Number(capacity) : null,
      }

      let eventId = id
      let previousPosterPath = existingPosterPath

      // Create a draft first because organizer insert policy allows drafts.
      if (!isEditing) {
        const { data, error: insertError } = await supabase
          .from('events')
          .insert({
            ...eventData,
            status: 'draft',
            created_by: user.id,
          })
          .select('id')
          .single()

        if (insertError) throw insertError

        eventId = data.id
        createdDraftId = data.id
      }

      if (!eventId) {
        throw new Error('Unable to identify the event.')
      }

      let newPosterPath = existingPosterPath

      if (posterFile) {
        uploadedPosterPath = await uploadPoster(
          posterFile,
          user.id,
          eventId
        )
        newPosterPath = uploadedPosterPath
      } else if (removePoster) {
        newPosterPath = null
      }

      const { data: updatedEvent, error: updateError } = await supabase
        .from('events')
        .update({
          ...eventData,
          poster_path: newPosterPath,
          status: 'pending',
        })
        .eq('id', eventId)
        .eq('created_by', user.id)
        .in('status', isEditing ? ['draft', 'rejected'] : ['draft'])
        .select('id')
        .maybeSingle()

      if (updateError) throw updateError

      if (!updatedEvent) {
        throw new Error(
          'The event could not be submitted. Its status may have changed or you may not have permission.'
        )
      }

      // Remove the previous poster only after the database update succeeds.
      if (
        previousPosterPath &&
        previousPosterPath !== newPosterPath &&
        previousPosterPath.startsWith(`${user.id}/`)
      ) {
        await supabase.storage
          .from('event-posters')
          .remove([previousPosterPath])
      }

      navigate('/organizer', { replace: true })
    } catch (err) {
      // Remove a newly uploaded file if the event update failed.
      if (uploadedPosterPath) {
        await supabase.storage
          .from('event-posters')
          .remove([uploadedPosterPath])
      }

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save event.'
      )

      // Keep a newly created draft available for recovery.
      if (createdDraftId) {
        setEventStatus('draft')
      }
    } finally {
      setLoading(false)
    }
  }

  if (pageLoading) {
    return (
      <div className="organizer-page">
        <div className="organizer-empty">
          Loading event details...
        </div>
      </div>
    )
  }

  const existingPosterUrl =
    existingPosterPath && !removePoster
      ? supabase.storage
          .from('event-posters')
          .getPublicUrl(existingPosterPath).data.publicUrl
      : ''

  const displayedPoster = posterPreview || existingPosterUrl

  return (
    <div className="organizer-page">
      <header className="organizer-header">
        <Link to="/organizer" className="organizer-brand">
          <span className="brand-icon">C</span>
          CampusEvents
        </Link>

        <Link to="/organizer" className="organizer-back">
          ← Back to dashboard
        </Link>
      </header>

      <main className="event-form-container">
        <span className="section-kicker">EVENT MANAGEMENT</span>

        <h1>
          {isEditing ? 'Edit your event.' : 'Create a college event.'}
        </h1>

        <p className="form-intro">
          {isEditing
            ? 'Update your event information and resubmit it for faculty approval.'
            : 'Provide accurate details. Your event will be submitted for faculty approval.'}
        </p>

        {isEditing && (
          <p>
            Current status: <strong>{eventStatus}</strong>
          </p>
        )}

        <form className="event-form" onSubmit={handleSubmit}>
          <label htmlFor="eventTitle">Event title *</label>
          <input
            id="eventTitle"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="e.g. National Level Technical Symposium"
            required
            maxLength={150}
          />

          <label htmlFor="eventDescription">Event description *</label>
          <textarea
            id="eventDescription"
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="Describe the event, activities and eligibility..."
            required
            maxLength={5000}
            rows={5}
          />

          <label htmlFor="eventCategory">Event category *</label>
          <select
            id="eventCategory"
            value={category}
            onChange={e => setCategory(e.target.value)}
            required
          >
            <option>Technical</option>
            <option>Cultural</option>
            <option>Sports</option>
            <option>Workshop</option>
            <option>Seminar</option>
            <option>Academic</option>
            <option>Other</option>
          </select>

          <label htmlFor="eventVenue">Venue *</label>
          <input
            id="eventVenue"
            value={venue}
            onChange={e => setVenue(e.target.value)}
            placeholder="Enter the college venue"
            required
            maxLength={200}
          />

          <div className="event-form-grid">
            <div>
              <label htmlFor="startsAt">Start date and time *</label>
              <input
                id="startsAt"
                type="datetime-local"
                value={startsAt}
                onChange={e => setStartsAt(e.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="endsAt">End date and time *</label>
              <input
                id="endsAt"
                type="datetime-local"
                value={endsAt}
                onChange={e => setEndsAt(e.target.value)}
                required
              />
            </div>
          </div>

          <label htmlFor="deadline">Registration deadline</label>
          <input
            id="deadline"
            type="datetime-local"
            value={deadline}
            onChange={e => setDeadline(e.target.value)}
          />

          <label htmlFor="capacity">Maximum participants</label>
          <input
            id="capacity"
            type="number"
            min="1"
            step="1"
            value={capacity}
            onChange={e => setCapacity(e.target.value)}
            placeholder="Leave empty for unlimited capacity"
          />

          <div className="poster-upload-section">
            <label htmlFor="eventPoster">Event poster</label>
            <p className="poster-help">
              Upload a JPEG, PNG or WebP image. Maximum file size: 5 MB.
            </p>

            <input
              id="eventPoster"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={e =>
                handlePosterChange(e.target.files?.[0] || null)
              }
            />

            {displayedPoster && (
              <div className="poster-preview-container">
                <img
                  src={displayedPoster}
                  alt="Event poster preview"
                  className="event-poster-preview"
                />

                <button
                  type="button"
                  className="remove-poster-button"
                  onClick={() => {
                    setPosterFile(null)
                    setRemovePoster(true)
                    setPosterPreview('')
                  }}
                >
                  Remove poster
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="organizer-error">{error}</div>
          )}

          <button type="submit" disabled={loading}>
            {loading
              ? 'Saving and uploading...'
              : isEditing
                ? 'Save Changes & Resubmit →'
                : 'Submit for Faculty Approval →'}
          </button>
        </form>
      </main>
    </div>
  )
}

export default CreateEvent
