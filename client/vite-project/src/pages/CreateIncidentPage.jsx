import { useState } from 'react'
import { ArrowLeft, CircleAlert } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { ErrorMessage } from '../components/IncidentUI'
import { getApiError } from '../lib/api'
import api from '../lib/api'

export default function CreateIncidentPage() {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [severity, setSeverity] = useState('medium')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (title.trim().length < 5 || description.trim().length < 10) {
      setError('Title must be at least 5 characters and description at least 10 characters.')
      return
    }
    setSubmitting(true)
    try {
      const { data } = await api.post('/incidents', {
        title: title.trim(),
        description: description.trim(),
        severity,
      })
      navigate(`/incidents/${data.incident._id}`)
    } catch (submitError) {
      setError(getApiError(submitError, 'Could not create the incident.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="page-content">
      <Link to="/incidents" className="back-link"><ArrowLeft size={16} /> Back to incidents</Link>
      <div className="form-page-heading">
        <p className="eyebrow">NEW RECORD</p>
        <h1>Create an incident</h1>
        <p className="muted">Capture the issue and its impact for your team.</p>
      </div>
      <form className="content-card incident-form" onSubmit={handleSubmit}>
        <div className="form-section-title"><CircleAlert size={18} /><h2>Incident details</h2></div>
        <ErrorMessage>{error}</ErrorMessage>
        <label>
          Title <span className="required-mark">*</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            minLength={5}
            maxLength={120}
            placeholder="Briefly describe the issue"
            required
          />
          <span className="field-hint">5–120 characters</span>
        </label>
        <label>
          Description <span className="required-mark">*</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            minLength={10}
            maxLength={2000}
            rows={6}
            placeholder="What happened? Include impact and relevant context."
            required
          />
          <span className="field-hint">{description.length}/2000 characters</span>
        </label>
        <label className="short-field">
          Severity
          <select value={severity} onChange={(event) => setSeverity(event.target.value)}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </label>
        <div className="form-actions">
          <Link className="secondary-button" to="/incidents">Cancel</Link>
          <button className="primary-button" type="submit" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create incident'}
          </button>
        </div>
      </form>
    </section>
  )
}
