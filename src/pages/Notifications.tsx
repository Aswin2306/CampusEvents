
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { NotificationItem } from '../components/NotificationBell'
import './Notifications.css'

function Notifications() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadNotifications = useCallback(async () => {
    setLoading(true)
    setError('')

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) {
      setError('Please log in to view notifications.')
      setLoading(false)
      return
    }

    const { data, error: queryError } = await supabase
      .from('notifications')
      .select('id, title, message, type, event_id, is_read, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (queryError) {
      setError(queryError.message)
    } else {
      setNotifications((data || []) as NotificationItem[])
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  const markAsRead = async (id: string) => {
    const { error: updateError } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setNotifications(current =>
      current.map(item =>
        item.id === id ? { ...item, is_read: true } : item
      )
    )
  }

  const markAllAsRead = async () => {
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return

    const { error: updateError } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setNotifications(current =>
      current.map(item => ({ ...item, is_read: true }))
    )
  }

  const unreadCount = notifications.filter(item => !item.is_read).length

  const filteredNotifications = notifications.filter(item => {
    if (filter === 'unread') return !item.is_read
    if (filter === 'read') return item.is_read
    return true
  })

  const formatDate = (value: string) =>
    new Date(value).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })

  return (
    <div className="notifications-page">
      <header className="notifications-page-header">
        <Link to="/" className="notifications-brand">
          <span>C</span>
          CampusEvents
        </Link>

        <Link to="/" className="notifications-back">
  Back to home
</Link>
      </header>

      <main className="notifications-container">
        <div className="notifications-heading">
          <div>
            <span className="notifications-kicker">YOUR UPDATES</span>
            <h1>Notifications</h1>
            <p>Stay informed about your campus activities.</p>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              className="notifications-mark-all"
              onClick={markAllAsRead}
            >
              Mark all as read
            </button>
          )}
        </div>

        <div className="notifications-summary">
          <div>
            <span>Total notifications</span>
            <strong>{notifications.length}</strong>
          </div>
          <div>
            <span>Unread</span>
            <strong>{unreadCount}</strong>
          </div>
          <div>
            <span>Read</span>
            <strong>{notifications.length - unreadCount}</strong>
          </div>
        </div>

        <div className="notifications-filters">
          <button
            type="button"
            className={filter === 'all' ? 'active' : ''}
            onClick={() => setFilter('all')}
          >
            All
          </button>
          <button
            type="button"
            className={filter === 'unread' ? 'active' : ''}
            onClick={() => setFilter('unread')}
          >
            Unread ({unreadCount})
          </button>
          <button
            type="button"
            className={filter === 'read' ? 'active' : ''}
            onClick={() => setFilter('read')}
          >
            Read
          </button>
        </div>

        {error && (
          <div className="notifications-error">{error}</div>
        )}

        {loading ? (
          <div className="notifications-empty">
            Loading notifications...
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="notifications-empty">
            <span>♧</span>
            <h3>
              {filter === 'unread'
                ? 'No unread notifications'
                : filter === 'read'
                  ? 'No read notifications'
                  : 'No notifications yet'}
            </h3>
            <p>Your updates will appear here when something happens.</p>
          </div>
        ) : (
          <div className="notifications-history">
            {filteredNotifications.map(item => (
              <article
                key={item.id}
                className={`notifications-history-item ${item.is_read ? 'read' : 'unread'}`}
              >
                <div className="notifications-history-indicator">
                  {!item.is_read && <span />}
                </div>

                <div className="notifications-history-content">
                  <div className="notifications-history-title">
                    <h3>{item.title}</h3>
                    <span>{item.type.replaceAll('_', ' ')}</span>
                  </div>

                  <p>{item.message}</p>

                  <time>{formatDate(item.created_at)}</time>
                </div>

                {!item.is_read && (
                  <button
                    type="button"
                    className="notifications-single-read"
                    onClick={() => markAsRead(item.id)}
                  >
                    Mark as read
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

export default Notifications
