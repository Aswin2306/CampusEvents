
import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

interface RoleProtectedRouteProps {
  children: React.ReactNode
  allowedRoles: string[]
}

function RoleProtectedRoute({
  children,
  allowedRoles,
}: RoleProtectedRouteProps) {
  const [status, setStatus] = useState<'loading' | 'allowed' | 'denied'>('loading')

  const roleKey = allowedRoles.join('|')

  useEffect(() => {
    let active = true

    const verifyRole = async () => {
      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser()

        if (error || !user) {
          if (active) setStatus('denied')
          return
        }

        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .single()

        if (
          profileError ||
          !profile ||
          !roleKey.split('|').includes(profile.role)
        ) {
          if (active) setStatus('denied')
          return
        }

        if (active) setStatus('allowed')
      } catch {
        if (active) setStatus('denied')
      }
    }

    verifyRole()

    return () => {
      active = false
    }
  }, [roleKey])

  if (status === 'loading') {
    return (
      <div style={{ padding: 40 }}>
        Verifying account permissions...
      </div>
    )
  }

  if (status === 'denied') {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

export default RoleProtectedRoute
