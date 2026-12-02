
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Html5Qrcode } from 'html5-qrcode'
import { supabase } from '../lib/supabase'
import './OrganizerDashboard.css'
import './EventParticipants.css'

interface EventDetails {
  id: string
  title: string
  category: string
  venue: string
  starts_at: string
}

interface Participant {
  registration_id: string
  student_id: string
  full_name: string
  email: string
  registration_status: string
  registered_at: string
  attendance_status: 'not_marked' | 'present' | 'absent'
}

interface QRValidationResult {
  success: boolean
  result: 'checked_in' | 'already_checked_in'
  student_name: string
  student_email: string
  event_title: string
}

function EventParticipants() {
  const { id } = useParams<{ id: string }>()

  const [event, setEvent] = useState<EventDetails | null>(null)
  const [participants, setParticipants] = useState<Participant[]>([])
  const [search, setSearch] = useState('')
  const [attendanceFilter, setAttendanceFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [scannerOpen, setScannerOpen] = useState(false)
  const [scanning, setScanning] = useState(false)

  const scanInProgress = useRef(false)

  const loadParticipants = useCallback(async () => {
    if (!id) {
      setError('Event ID is missing.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        throw new Error('Please log in again.')
      }

      const { data: eventData, error: eventError } = await supabase
        .from('events')
        .select('id, title, category, venue, starts_at')
        .eq('id', id)
        .eq('created_by', user.id)
        .single()

      if (eventError) throw eventError

      setEvent(eventData)

      const { data, error: participantsError } = await supabase.rpc(
        'get_event_participants',
        { p_event_id: id }
      )

      if (participantsError) throw participantsError

      setParticipants((data || []) as Participant[])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load participants.'
      )
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadParticipants()
  }, [loadParticipants])

  const handleQRScan = useCallback(async (decodedText: string) => {
    if (!id) return

    setError('')
    setNotice('')

    try {
      const { data, error: validationError } = await supabase.rpc(
        'validate_event_qr',
        {
          p_event_id: id,
          p_qr_token: decodedText.trim(),
        }
      )

      if (validationError) throw validationError

      const result = data as QRValidationResult

      if (result.result === 'checked_in') {
        setNotice(
          `Successfully checked in ${result.student_name} for ${result.event_title}.`
        )
      } else if (result.result === 'already_checked_in') {
        setNotice(
          `${result.student_name} has already been checked in.`
        )
      }

      const { data: refreshedData, error: refreshError } =
        await supabase.rpc('get_event_participants', {
          p_event_id: id,
        })

      if (refreshError) throw refreshError

      setParticipants((refreshedData || []) as Participant[])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to validate this QR pass.'
      )
    }
  }, [id])

  useEffect(() => {
    if (!scannerOpen) return

    let active = true
    let scanner: Html5Qrcode | null = null

    const startScanner = async () => {
      try {
        scanner = new Html5Qrcode('event-qr-reader')

        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1,
          },
          async decodedText => {
            if (!active || scanInProgress.current) return

            scanInProgress.current = true
            setScanning(true)

            try {
              if (scanner?.isScanning) {
                await scanner.stop()
              }

              if (active) {
                setScannerOpen(false)
                await handleQRScan(decodedText)
              }
            } catch (err) {
              setError(
                err instanceof Error
                  ? err.message
                  : 'Unable to process the scanned QR code.'
              )
            } finally {
              scanInProgress.current = false
              setScanning(false)
            }
          },
          () => {
            // Ignore normal camera frames where no QR code is detected.
          }
        )
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to start the camera. Please check camera permissions.'
          )
          setScannerOpen(false)
        }
      }
    }

    startScanner()

    return () => {
      active = false

      if (scanner) {
        if (scanner.isScanning) {
          scanner.stop()
            .then(() => scanner?.clear())
            .catch(() => {})
        } else {
          scanner.clear()
        }
      }
    }
  }, [scannerOpen, handleQRScan])

  const handleAttendanceChange = async (
    registrationId: string,
    attendanceStatus: Participant['attendance_status']
  ) => {
    setUpdatingId(registrationId)
    setError('')
    setNotice('')

    try {
      const { error: updateError } = await supabase.rpc(
        'set_event_attendance',
        {
          p_registration_id: registrationId,
          p_attendance_status: attendanceStatus,
        }
      )

      if (updateError) throw updateError

      setParticipants(current =>
        current.map(participant =>
          participant.registration_id === registrationId
            ? {
                ...participant,
                attendance_status: attendanceStatus,
              }
            : participant
        )
      )

      setNotice('Attendance updated successfully.')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update attendance.'
      )
    } finally {
      setUpdatingId(null)
    }
  }

  const filteredParticipants = useMemo(() => {
    const searchText = search.trim().toLowerCase()

    return participants.filter(participant => {
      const matchesSearch =
        participant.full_name.toLowerCase().includes(searchText) ||
        participant.email.toLowerCase().includes(searchText)

      const matchesAttendance =
        attendanceFilter === 'all' ||
        participant.attendance_status === attendanceFilter

      return matchesSearch && matchesAttendance
    })
  }, [participants, search, attendanceFilter])

  const registeredCount = participants.filter(
    participant => participant.registration_status === 'registered'
  ).length

  const presentCount = participants.filter(
    participant => participant.attendance_status === 'present'
  ).length

  const absentCount = participants.filter(
    participant => participant.attendance_status === 'absent'
  ).length

  const notMarkedCount = participants.filter(
    participant => participant.attendance_status === 'not_marked'
  ).length

  const exportCSV = () => {
    const escapeCSV = (value: string) =>
      `"${String(value).replace(/"/g, '""')}"`

    const headers = [
      'Student Name',
      'College Email',
      'Registration Status',
      'Attendance',
      'Registration Date',
    ]

    const rows = filteredParticipants.map(participant => [
      participant.full_name,
      participant.email,
      participant.registration_status,
      participant.attendance_status,
      new Date(participant.registered_at).toLocaleString('en-IN'),
    ])

    const csvContent = [headers, ...rows]
      .map(row => row.map(escapeCSV).join(','))
      .join('\r\n')

    const blob = new Blob(
      ['\uFEFF' + csvContent],
      { type: 'text/csv;charset=utf-8;' }
    )

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = `event-participants-${id}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="organizer-page">
        <div className="organizer-empty">
          Loading participants...
        </div>
      </div>
    )
  }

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

      <main className="participants-main">
        <div className="participants-heading">
          <div>
            <span className="section-kicker">
              ORGANIZER PORTAL / PARTICIPANTS
            </span>

            <h1>{event?.title || 'Event Participants'}</h1>

            <p>
              {event?.category} · {event?.venue}
            </p>

            {event && (
              <span className="participants-event-date">
                {new Date(event.starts_at).toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </span>
            )}
          </div>

          <div className="participants-action-buttons">
            <button
              className="participants-scan-button"
              onClick={() => {
                setError('')
                setNotice('')
                setScannerOpen(true)
              }}
              disabled={scannerOpen || scanning}
            >
              Scan QR Pass
            </button>

            <button
              className="participants-export-button"
              onClick={exportCSV}
              disabled={filteredParticipants.length === 0}
            >
              ↓ Export CSV
            </button>
          </div>
        </div>

        {error && (
          <div className="organizer-error">
            {error}
          </div>
        )}

        {notice && (
          <div className="organizer-success">
            {notice}
          </div>
        )}

        {scannerOpen && (
          <section className="qr-scanner-panel">
            <div className="qr-scanner-heading">
              <div>
                <span className="section-kicker">
                  EVENT CHECK-IN
                </span>
                <h2>Scan student event pass</h2>
                <p>Position the student's QR code inside the camera frame.</p>
              </div>

              <button
                className="qr-scanner-close"
                onClick={() => setScannerOpen(false)}
              >
                Close scanner
              </button>
            </div>

            <div
              id="event-qr-reader"
              className="event-qr-reader"
            />

            <p className="qr-scanner-help">
              Allow camera access when your browser asks for permission.
              Use HTTPS or localhost for camera access.
            </p>
          </section>
        )}

        <section className="participants-stats">
          <div>
            <span>REGISTERED STUDENTS</span>
            <strong>{registeredCount}</strong>
          </div>

          <div>
            <span>PRESENT</span>
            <strong>{presentCount}</strong>
          </div>

          <div>
            <span>ABSENT</span>
            <strong>{absentCount}</strong>
          </div>

          <div>
            <span>NOT MARKED</span>
            <strong>{notMarkedCount}</strong>
          </div>
        </section>

        <section className="participants-section">
          <div className="participants-section-heading">
            <div>
              <span className="section-kicker">
                REGISTRATION MANAGEMENT
              </span>
              <h2>Registered participants</h2>
            </div>

            <span>{filteredParticipants.length} shown</span>
          </div>

          <div className="participants-filters">
            <input
              type="search"
              placeholder="Search by student name or email..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            <select
              value={attendanceFilter}
              onChange={e => setAttendanceFilter(e.target.value)}
            >
              <option value="all">All attendance</option>
              <option value="not_marked">Not marked</option>
              <option value="present">Present</option>
              <option value="absent">Absent</option>
            </select>
          </div>

          {participants.length === 0 ? (
            <div className="organizer-empty">
              <h3>No registered students yet</h3>
              <p>
                Students who register for this event will appear here.
              </p>
            </div>
          ) : filteredParticipants.length === 0 ? (
            <div className="organizer-empty">
              <h3>No matching participants</h3>
              <p>Try changing your search or attendance filter.</p>
            </div>
          ) : (
            <div className="participants-table-wrapper">
              <table className="participants-table">
                <thead>
                  <tr>
                    <th>STUDENT</th>
                    <th>REGISTERED ON</th>
                    <th>REGISTRATION</th>
                    <th>ATTENDANCE</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredParticipants.map(participant => (
                    <tr key={participant.registration_id}>
                      <td>
                        <strong>{participant.full_name}</strong>
                        <span className="participant-email">
                          {participant.email}
                        </span>
                      </td>

                      <td>
                        {new Date(
                          participant.registered_at
                        ).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>

                      <td>
                        <span className="participant-registration-status">
                          {participant.registration_status}
                        </span>
                      </td>

                      <td>
                        <select
                          className={`attendance-select ${participant.attendance_status}`}
                          value={participant.attendance_status}
                          disabled={
                            updatingId === participant.registration_id ||
                            participant.registration_status !== 'registered'
                          }
                          onChange={e =>
                            handleAttendanceChange(
                              participant.registration_id,
                              e.target.value as Participant['attendance_status']
                            )
                          }
                        >
                          <option value="not_marked">Not marked</option>
                          <option value="present">Present</option>
                          <option value="absent">Absent</option>
                        </select>

                        {updatingId === participant.registration_id && (
                          <span className="attendance-saving">
                            Saving...
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

export default EventParticipants
