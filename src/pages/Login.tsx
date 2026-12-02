
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import './Auth.css'

type UserRole = 'student' | 'organizer' | 'faculty' | 'admin'

const roleRoutes: Record<UserRole, string> = {
  student: '/student',
  organizer: '/organizer',
  faculty: '/faculty',
  admin: '/admin',
}

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const navigate = useNavigate()

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    setMessage('')

    const normalizedEmail = email.trim().toLowerCase()

    if (!/^[^\s@]+@kgcas\.com$/.test(normalizedEmail)) {
      setError('Please use your official @kgcas.com college email.')
      return
    }

    setLoading(true)

    try {
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        })

      if (loginError) throw loginError

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .single()

      if (profileError || !profile) {
        await supabase.auth.signOut()
        throw new Error(
          'Your account profile could not be verified. Please contact the administrator.'
        )
      }

      const role = profile.role as UserRole

      if (!Object.prototype.hasOwnProperty.call(roleRoutes, role)) {
        await supabase.auth.signOut()
        throw new Error(
          'Your account has an invalid role. Please contact the administrator.'
        )
      }

      navigate(roleRoutes[role], { replace: true })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Login failed. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handlePasswordReset = async () => {
    setError('')
    setMessage('')

    const normalizedEmail = email.trim().toLowerCase()

    if (!/^[^\s@]+@kgcas\.com$/.test(normalizedEmail)) {
      setError('Enter your official @kgcas.com email first.')
      return
    }

    setLoading(true)

    try {
      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(normalizedEmail, {
          redirectTo: `${window.location.origin}/login`,
        })

      if (resetError) throw resetError

      setMessage(
        'If an account exists for this email, a password reset link will be sent.'
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to request a password reset.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-brand">
        <Link to="/" className="brand">
          <span className="brand-icon">C</span>
          <span>campus<span className="brand-light">events</span></span>
        </Link>
        <span className="auth-tagline">YOUR CAMPUS. YOUR MOMENTS.</span>
      </div>

      <div className="auth-card">
        <div className="auth-heading">
          <span className="section-kicker">WELCOME BACK</span>
          <h1>Good to see <span>you.</span></h1>
          <p>Log in using your official college account.</p>
        </div>

        <form onSubmit={handleLogin} className="auth-form">
          <label htmlFor="loginEmail">College email address</label>
          <input
            id="loginEmail"
            type="email"
            placeholder="yourname@kgcas.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            autoComplete="email"
          />

          <label htmlFor="loginPassword">Password</label>
          <input
            id="loginPassword"
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />

          <button
            type="button"
            className="forgot-link"
            onClick={handlePasswordReset}
            disabled={loading}
          >
            Forgot password?
          </button>

          {error && <div className="auth-message error">{error}</div>}
          {message && <div className="auth-message success">{message}</div>}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? 'Logging in...' : 'Log In →'}
          </button>
        </form>

        <p className="auth-switch">
          New to CampusEvents? <Link to="/signup">Create an account</Link>
        </p>

        <p className="auth-footnote">
          Secure college access · KGCAS college email required.
        </p>
      </div>

      <div className="auth-bottom">
        © {new Date().getFullYear()} CampusEvents · Made for campus life.
      </div>
    </div>
  )
}

export default Login
