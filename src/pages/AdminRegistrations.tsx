
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AdminSidebar from '../components/AdminSidebar.tsx'
import './AdminRegistrations.css'
import NotificationBell from '../components/NotificationBell'

interface AdminRegistration {
  registration_id: string
  event_id: string
  student_id: string
  registration_status: string
  registered_at: string
  attendance_status: string
  event_title: string
  event_category: string
  event_venue: string
  event_starts_at: string
  student_name: string
  student_email: string
}

function AdminRegistrations() {
  const navigate = useNavigate()

  const [registrations, setRegistrations] = useState<AdminRegistration[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [eventFilter, setEventFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [attendanceFilter, setAttendanceFilter] = useState('all')
  const [error, setError] = useState('')

  const loadRegistrations = useCallback(async () => {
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

      const { data, error: registrationsError } =
        await supabase.rpc('get_admin_registrations')

      if (registrationsError) throw registrationsError

      setRegistrations((data || []) as AdminRegistration[])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load registration records.'
      )
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    loadRegistrations()
  }, [loadRegistrations])

  const eventOptions = useMemo(() => {
    const uniqueEvents = new Map<string, string>()

    registrations.forEach(registration => {
      uniqueEvents.set(registration.event_id, registration.event_title)
    })

    return Array.from(uniqueEvents, ([id, title]) => ({ id, title }))
      .sort((a, b) => a.title.localeCompare(b.title))
  }, [registrations])

  const filteredRegistrations = useMemo(() => {
    const query = search.trim().toLowerCase()

    return registrations.filter(registration => {
      const matchesSearch =
        !query ||
        registration.student_name.toLowerCase().includes(query) ||
        registration.student_email.toLowerCase().includes(query) ||
        registration.event_title.toLowerCase().includes(query)

      const matchesEvent =
        eventFilter === 'all' || registration.event_id === eventFilter

      const matchesStatus =
        statusFilter === 'all' ||
        registration.registration_status === statusFilter

      const matchesAttendance =
        attendanceFilter === 'all' ||
        registration.attendance_status === attendanceFilter

      return (
        matchesSearch &&
        matchesEvent &&
        matchesStatus &&
        matchesAttendance
      )
    })
  }, [registrations, search, eventFilter, statusFilter, attendanceFilter])

  const activeCount = registrations.filter(
    item => item.registration_status === 'registered'
  ).length

  const cancelledCount = registrations.filter(
    item => item.registration_status === 'cancelled'
  ).length

  const presentCount = registrations.filter(
    item =>
      item.registration_status === 'registered' &&
      item.attendance_status === 'present'
  ).length

  const absentCount = registrations.filter(
    item =>
      item.registration_status === 'registered' &&
      item.attendance_status === 'absent'
  ).length

  const formatDate = (value: string) =>
    new Date(value).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })

  const exportCSV = () => {
    const headers = [
      'Student Name',
      'Student Email',
      'Event',
      'Category',
      'Venue',
      'Event Date',
      'Registration Status',
      'Attendance Status',
      'Registered At',
    ]

    const rows = filteredRegistrations.map(item => [
      item.student_name,
      item.student_email,
      item.event_title,
      item.event_category,
      item.event_venue,
      formatDate(item.event_starts_at),
      item.registration_status,
      item.attendance_status,
      formatDate(item.registered_at),
    ])

    const escapeCSV = (value: string) =>
      `"${String(value ?? '').replace(/"/g, '""')}"`

    const csv = [headers, ...rows]
      .map(row => row.map(escapeCSV).join(','))
      .join('\r\n')

    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    })

    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'campusevents-registrations.csv'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="admin-registrations-layout">
      <AdminSidebar activePage="registrations" />

      <main className="admin-registrations-main">
        <header className="admin-registrations-header">
  <div>
    <span>PLATFORM ADMINISTRATION</span>
    <h1>Registration Management</h1>
    <p>Monitor student participation across all campus events.</p>
  </div>

  <div className="admin-registrations-header-actions">
    <NotificationBell />

    <Link to="/admin" className="admin-registrations-back">
      ← Dashboard
    </Link>
  </div>
</header>

        <section className="admin-registration-stats">
          <article>
            <span>Total Registrations</span>
            <strong>{loading ? '—' : registrations.length}</strong>
          </article>

          <article>
            <span>Active Registrations</span>
            <strong>{loading ? '—' : activeCount}</strong>
          </article>

          <article>
            <span>Present</span>
            <strong>{loading ? '—' : presentCount}</strong>
          </article>

          <article>
            <span>Absent</span>
            <strong>{loading ? '—' : absentCount}</strong>
          </article>

          <article>
            <span>Cancelled</span>
            <strong>{loading ? '—' : cancelledCount}</strong>
          </article>
        </section>

        {error && (
          <div className="admin-registrations-error">{error}</div>
        )}

        <section className="admin-registrations-panel">
          <div className="admin-registrations-panel-heading">
            <div>
              <span>PARTICIPATION DIRECTORY</span>
              <h2>All registrations</h2>
            </div>

            <div className="admin-registrations-panel-actions">
              <button
                type="button"
                onClick={loadRegistrations}
                disabled={loading}
              >
                ↻ Refresh
              </button>

              <button
                type="button"
                className="admin-registration-export"
                onClick={exportCSV}
                disabled={loading || filteredRegistrations.length === 0}
              >
                ↓ Export CSV
              </button>
            </div>
          </div>

          <div className="admin-registrations-filters">
            <input
              type="search"
              placeholder="Search student, email or event..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />

            <select
              value={eventFilter}
              onChange={event => setEventFilter(event.target.value)}
            >
              <option value="all">All events</option>
              {eventOptions.map(event => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={event => setStatusFilter(event.target.value)}
            >
              <option value="all">All registration statuses</option>
              <option value="registered">Registered</option>
              <option value="cancelled">Cancelled</option>
            </select>

            <select
              value={attendanceFilter}
              onChange={event => setAttendanceFilter(event.target.value)}
            >
              <option value="all">All attendance statuses</option>
              <option value="not_marked">Not marked</option>
              <option value="present">Present</option>
              <option value="absent">Absent</option>
            </select>
          </div>

          {loading ? (
            <div className="admin-registrations-empty">
              Loading registration records...
            </div>
          ) : filteredRegistrations.length === 0 ? (
            <div className="admin-registrations-empty">
              <h3>No registrations found</h3>
              <p>Try changing your search or filters.</p>
            </div>
          ) : (
            <div className="admin-registrations-table-wrap">
              <table className="admin-registrations-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Event</th>
                    <th>Event Date</th>
                    <th>Registered On</th>
                    <th>Status</th>
                    <th>Attendance</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredRegistrations.map(item => (
                    <tr key={item.registration_id}>
                      <td>
                        <div className="admin-registration-student">
                          <span>
                            {(item.student_name || item.student_email)
                              .charAt(0)
                              .toUpperCase()}
                          </span>

                          <div>
                            <strong>{item.student_name}</strong>
                            <small>{item.student_email}</small>
                          </div>
                        </div>
                      </td>

                      <td>
                        <strong>{item.event_title}</strong>
                        <small className="admin-registration-subtext">
                          {item.event_category} · {item.event_venue}
                        </small>
                      </td>

                      <td>{formatDate(item.event_starts_at)}</td>
                      <td>{formatDate(item.registered_at)}</td>

                      <td>
                        <span
                          className={`admin-registration-status ${item.registration_status}`}
                        >
                          {item.registration_status}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`admin-attendance-status ${item.attendance_status}`}
                        >
                          {item.attendance_status.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="admin-registrations-count">
            Showing {filteredRegistrations.length} of {registrations.length} registrations
          </p>
        </section>

        <footer className="admin-registrations-footer">
          CampusEvents · Administrator Workspace
        </footer>
      </main>
    </div>
  )
}

export default AdminRegistrations
