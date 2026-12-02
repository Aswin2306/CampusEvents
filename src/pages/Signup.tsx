
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import './Auth.css'

function Signup() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const handleSignup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    setMessage('')

    const normalizedEmail = email.trim().toLowerCase()

    if (!/^[^\s@]+@kgcas\.com$/.test(normalizedEmail)) {
      setError('Please use your official @kgcas.com college email.')
      return
    }

    if (password.length < 8) {
      setError('Your password must contain at least 8 characters.')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)

    try {
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            full_name: name.trim(),
          },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      })

      if (error) throw error

      if (data.session) {
        setMessage('Your account has been created. You can now log in.')
      } else {
        setMessage('Registration successful! Please check your college email and click the verification link before logging in.')
      }

      setName('')
      setEmail('')
      setPassword('')
      setConfirmPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed. Please try again.')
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
          <span className="section-kicker">JOIN THE COMMUNITY</span>
          <h1>Create your <span>account.</span></h1>
          <p>Register with your official KGCAS college email.</p>
        </div>

        <form onSubmit={handleSignup} className="auth-form">
          <label htmlFor="fullName">Full name</label>
          <input
            id="fullName"
            type="text"
            placeholder="Enter your full name"
            value={name}
            onChange={e => setName(e.target.value)}
            required
            maxLength={100}
            autoComplete="name"
          />

          <label htmlFor="collegeEmail">College email address</label>
          <input
            id="collegeEmail"
            type="email"
            placeholder="yourname@kgcas.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            autoComplete="email"
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            placeholder="Minimum 8 characters"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            minLength={8}
            autoComplete="new-password"
          />

          <label htmlFor="confirmPassword">Confirm password</label>
          <input
            id="confirmPassword"
            type="password"
            placeholder="Enter your password again"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            required
            autoComplete="new-password"
          />

          {error && <div className="auth-message error">{error}</div>}
          {message && <div className="auth-message success">{message}</div>}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? 'Creating account...' : 'Create Student Account →'}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Log in</Link>
        </p>

        <p className="auth-footnote">
          Only official @kgcas.com email addresses are accepted.
        </p>
      </div>

      <div className="auth-bottom">© {new Date().getFullYear()} CampusEvents · Made for campus life.</div>
    </div>
  )
}

export default Signup
