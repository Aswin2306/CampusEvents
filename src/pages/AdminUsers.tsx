
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AdminSidebar from '../components/AdminSidebar'
import NotificationBell from '../components/NotificationBell'
import './AdminUsers.css'

type UserRole = 'student' | 'organizer' | 'faculty' | 'admin'

interface AdminUser {
  id: string
  email: string
  full_name: string
  role: UserRole
  created_at: string
}

const roles: UserRole[] = ['student', 'organizer', 'faculty', 'admin']

function AdminUsers() {
  const navigate = useNavigate()

  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const loadUsers = useCallback(async () => {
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

      const { data, error: usersError } =
        await supabase.rpc('get_admin_users')

      if (usersError) throw usersError

      setUsers((data || []) as AdminUser[])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load user accounts.'
      )
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase()

    return users.filter(user => {
      const matchesSearch =
        !query ||
        user.full_name?.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query)

      const matchesRole =
        roleFilter === 'all' || user.role === roleFilter

      return matchesSearch && matchesRole
    })
  }, [users, search, roleFilter])

  const updateRole = async (
    userId: string,
    newRole: UserRole
  ) => {
    const targetUser = users.find(user => user.id === userId)

    if (!targetUser || targetUser.role === newRole) return

    const confirmed = window.confirm(
      `Change ${targetUser.email}'s role from ${targetUser.role} to ${newRole}?`
    )

    if (!confirmed) return

    setUpdatingId(userId)
    setMessage('')
    setError('')

    try {
      const { error: updateError } = await supabase.rpc(
        'admin_update_user_role',
        {
          p_user_id: userId,
          p_new_role: newRole,
        }
      )

      if (updateError) throw updateError

      setUsers(current =>
        current.map(user =>
          user.id === userId
            ? { ...user, role: newRole }
            : user
        )
      )

      setMessage(`Role updated successfully for ${targetUser.email}.`)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update the user role.'
      )
    } finally {
      setUpdatingId(null)
    }
  }

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })

  const roleCounts = {
    student: users.filter(user => user.role === 'student').length,
    organizer: users.filter(user => user.role === 'organizer').length,
    faculty: users.filter(user => user.role === 'faculty').length,
    admin: users.filter(user => user.role === 'admin').length,
  }

  return (
    <div className="admin-users-layout">
      <AdminSidebar activePage="users" />

      <main className="admin-users-main">
        <header className="admin-users-header">
          <div>
            <span>PLATFORM ADMINISTRATION</span>
            <h1>User Management</h1>
            <p>View and manage CampusEvents user accounts.</p>
          </div>

          <div className="admin-users-header-actions">
            <NotificationBell />
            <Link to="/admin" className="admin-users-back">
              ← Dashboard
            </Link>
          </div>
        </header>

        <section className="admin-users-summary">
          <article>
            <span>Total Users</span>
            <strong>{loading ? '—' : users.length}</strong>
          </article>

          <article>
            <span>Students</span>
            <strong>{loading ? '—' : roleCounts.student}</strong>
          </article>

          <article>
            <span>Organizers</span>
            <strong>{loading ? '—' : roleCounts.organizer}</strong>
          </article>

          <article>
            <span>Faculty</span>
            <strong>{loading ? '—' : roleCounts.faculty}</strong>
          </article>

          <article>
            <span>Administrators</span>
            <strong>{loading ? '—' : roleCounts.admin}</strong>
          </article>
        </section>

        {message && (
          <div className="admin-users-message success">
            {message}
          </div>
        )}

        {error && (
          <div className="admin-users-message error">
            {error}
          </div>
        )}

        <section className="admin-users-panel">
          <div className="admin-users-panel-heading">
            <div>
              <span>ACCOUNT DIRECTORY</span>
              <h2>Registered accounts</h2>
            </div>

            <button
              type="button"
              onClick={loadUsers}
              disabled={loading || updatingId !== null}
            >
              ↻ Refresh
            </button>
          </div>

          <div className="admin-users-filters">
            <input
              type="search"
              placeholder="Search by name or email..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />

            <select
              value={roleFilter}
              onChange={event => setRoleFilter(event.target.value)}
            >
              <option value="all">All roles</option>
              {roles.map(role => (
                <option value={role} key={role}>
                  {role.charAt(0).toUpperCase() + role.slice(1)}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="admin-users-empty">
              Loading user accounts...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="admin-users-empty">
              <h3>No users found</h3>
              <p>Try changing your search or role filter.</p>
            </div>
          ) : (
            <div className="admin-users-table-wrap">
              <table className="admin-users-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Joined</th>
                    <th>Change Role</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredUsers.map(user => (
                    <tr key={user.id}>
                      <td>
                        <div className="admin-user-name">
                          <span>
                            {(user.full_name?.trim() || user.email)
                              .charAt(0)
                              .toUpperCase()}
                          </span>
                          <strong>
                            {user.full_name || 'Name unavailable'}
                          </strong>
                        </div>
                      </td>

                      <td>{user.email}</td>

                      <td>
                        <span className={`admin-role-badge ${user.role}`}>
                          {user.role}
                        </span>
                      </td>

                      <td>{formatDate(user.created_at)}</td>

                      <td>
                        <select
                          aria-label={`Change role for ${user.email}`}
                          value={user.role}
                          disabled={
                            updatingId === user.id ||
                            updatingId !== null
                          }
                          onChange={event =>
                            updateRole(
                              user.id,
                              event.target.value as UserRole
                            )
                          }
                        >
                          {roles.map(role => (
                            <option value={role} key={role}>
                              {role.charAt(0).toUpperCase() + role.slice(1)}
                            </option>
                          ))}
                        </select>

                        {updatingId === user.id && (
                          <small className="admin-role-updating">
                            Updating...
                          </small>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="admin-users-count">
            Showing {filteredUsers.length} of {users.length} accounts
          </p>
        </section>

        <footer className="admin-users-footer">
          CampusEvents · Administrator Workspace
        </footer>
      </main>
    </div>
  )
}

export default AdminUsers
