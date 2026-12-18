import { useState } from 'react'
import { Activity, ArrowRight, LockKeyhole } from 'lucide-react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../context/useAuth'
import { getApiError } from '../lib/api'

export default function LoginPage() {
  const { user, loading, login } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading) return <div className="full-page-state">Checking your session…</div>
  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login({ email: email.trim(), password })
      navigate(location.state?.from?.pathname || '/', { replace: true })
    } catch (loginError) {
      setError(getApiError(loginError, 'Unable to sign in. Check your connection and try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-panel">
        <div className="login-brand"><span className="brand-mark"><Activity size={20} /></span><span>OpsDesk</span></div>
        <p className="eyebrow">INCIDENT OPERATIONS</p>
        <h1>Welcome back</h1>
        <p className="login-subtitle">Sign in to your operations workspace.</p>
        <form className="form-stack login-form" onSubmit={handleSubmit}>
          <label>
            Work email
            <input
              type="email"
              name="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@company.com"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              required
            />
          </label>
          {error && <div className="error-message" role="alert">{error}</div>}
          <button className="primary-button login-submit" type="submit" disabled={submitting}>
            <LockKeyhole size={16} />
            {submitting ? 'Signing in…' : 'Sign in'}
            {!submitting && <ArrowRight size={16} />}
          </button>
        </form>
        <p className="login-footnote">Access is managed by your OpsDesk administrator.</p>
      </section>
    </main>
  )
}
