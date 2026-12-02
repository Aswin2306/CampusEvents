
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import './NotificationBell.css'

export interface NotificationItem {
  id: string
  title: string
  message: string
  type: string
  event_id: string | null
  is_read: boolean
  created_at: string
}

function NotificationBell() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadNotifications = useCallback(async () => {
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
      .limit(30)

    if (queryError) {
      setError(queryError.message)
      setLoading(false)
      return
    }

    const items = (data || []) as NotificationItem[]
    setNotifications(items)
    setUnreadCount(items.filter(item => !item.is_read).length)
    setError('')
    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true
    let channel: ReturnType<typeof supabase.channel> | undefined

    const setup = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!active || !user) {
        setLoading(false)
        return
      }

      await loadNotifications()

      if (!active) return

      channel = supabase
        .channel(`notifications-${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${user.id}`,
          },
          () => {
            loadNotifications()
          }
        )
        .subscribe()
    }

    setup()

    return () => {
      active = false
      if (channel) {
        supabase.removeChannel(channel)
      }
    }
  }, [loadNotifications])

  const markAsRead = async (notificationId: string) => {
    const { error: updateError } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setNotifications(current =>
      current.map(item =>
        item.id === notificationId ? { ...item, is_read: true } : item
      )
    )
    setUnreadCount(current => Math.max(0, current - 1))
  }

  const markAllAsRead = async () => {
    const unreadIds = notifications
      .filter(item => !item.is_read)
      .map(item => item.id)

    if (unreadIds.length === 0) return

    const { error: updateError } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .in('id', unreadIds)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setNotifications(current =>
      current.map(item => ({ ...item, is_read: true }))
    )
    setUnreadCount(0)
  }

  const formatTime = (value: string) =>
    new Date(value).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })

  return (
    <div className="notification-wrapper">
      <button
        type="button"
        className="notification-bell-button"
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
        onClick={() => {
          setOpen(current => !current)
          setError('')
        }}
      >
        <span className="notification-bell-icon">♧</span>
        {unreadCount > 0 && (
          <span className="notification-badge">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            className="notification-backdrop"
            aria-label="Close notifications"
            onClick={() => setOpen(false)}
          />

          <section className="notification-dropdown">
            <div className="notification-dropdown-header">
              <div>
                <h3>Notifications</h3>
                <span>
                  {unreadCount} unread
                </span>
              </div>

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="notification-mark-all"
                >
                  Mark all read
                </button>
              )}
            </div>

            {error && (
              <p className="notification-error">{error}</p>
            )}

            {loading ? (
              <div className="notification-empty">
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="notification-empty">
                <span>♧</span>
                <p>You're all caught up!</p>
                <small>New notifications will appear here.</small>
              </div>
            ) : (
              <div className="notification-list">
                {notifications.slice(0, 8).map(item => (
                  <article
                    key={item.id}
                    className={`notification-item ${item.is_read ? 'read' : 'unread'}`}
                  >
                    <div className="notification-item-content">
                      <div className="notification-item-heading">
                        <strong>{item.title}</strong>
                        {!item.is_read && (
                          <span className="notification-unread-dot" />
                        )}
                      </div>

                      <p>{item.message}</p>
                      <time>{formatTime(item.created_at)}</time>

                      {!item.is_read && (
                        <button
                          type="button"
                          className="notification-read-button"
                          onClick={() => markAsRead(item.id)}
                        >
                          Mark as read
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}

            <Link
              to="/notifications"
              className="notification-view-all"
              onClick={() => setOpen(false)}
            >
              View all notifications →
            </Link>
          </section>
        </>
      )}
    </div>
  )
}

export default NotificationBell
