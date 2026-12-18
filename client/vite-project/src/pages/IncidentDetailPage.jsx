import { useEffect, useState } from 'react'
import { ArrowLeft, Check, UserRound } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { ErrorMessage, SeverityBadge, StatusBadge } from '../components/IncidentUI'
import { formatDate, formatIdentity } from '../lib/formatters'
import useAuth from '../context/useAuth'
import { getApiError } from '../lib/api'
import api from '../lib/api'

const nextStatuses = {
  open: ['investigating'],
  investigating: ['resolved'],
  resolved: ['closed'],
  closed: [],
}

function objectId(value) {
  return value && typeof value === 'object' ? value._id : value
}

export default function IncidentDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const [incident, setIncident] = useState(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [severity, setSeverity] = useState('medium')
  const [status, setStatus] = useState('open')
  const [assignee, setAssignee] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    async function loadIncident() {
      try {
        const { data } = await api.get(`/incidents/${id}`)
        if (!active) return
        setIncident(data.incident)
        setTitle(data.incident.title)
        setDescription(data.incident.description)
        setSeverity(data.incident.severity)
        setStatus(data.incident.status)
        setAssignee(objectId(data.incident.assignedTo) || '')
      } catch (loadError) {
        if (active) setError(getApiError(loadError, 'Could not load this incident.'))
      } finally {
        if (active) setLoading(false)
      }
    }
    loadIncident()
    return () => { active = false }
  }, [id])

  async function saveChanges(event) {
    event.preventDefault()
    if (!incident) return
    if (status === 'closed' && incident.status !== 'closed'
      && !window.confirm('Close this resolved incident? This action cannot be undone.')) return
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const { data } = await api.patch(`/incidents/${id}`, {
        title: title.trim(),
        description: description.trim(),
        severity,
        status,
      })
      setIncident(data.incident)
      setMessage('Incident updated.')
    } catch (saveError) {
      setError(getApiError(saveError, 'Could not update this incident.'))
    } finally {
      setSaving(false)
    }
  }

  async function assignIncident(event) {
    event.preventDefault()
    if (!assignee.trim()) return
    if (!window.confirm('Assign this incident to the entered Engineer account?')) return
    setAssigning(true)
    setError('')
    setMessage('')
    try {
      const { data } = await api.patch(`/incidents/${id}/assign`, { assignedTo: assignee.trim() })
      setIncident(data.incident)
      setAssignee(objectId(data.incident.assignedTo) || '')
      setMessage('Incident assigned.')
    } catch (assignError) {
      setError(getApiError(assignError, 'Could not assign this incident.'))
    } finally {
      setAssigning(false)
    }
  }

  if (loading) return <section className="page-content"><div className="state-card">Loading incident…</div></section>
  if (!incident) {
    return (
      <section className="page-content">
        <Link to="/incidents" className="back-link"><ArrowLeft size={16} /> Back to incidents</Link>
        <ErrorMessage>{error || 'Incident not found.'}</ErrorMessage>
      </section>
    )
  }

  const choices = nextStatuses[incident.status] || []
  return (
    <section className="page-content">
      <Link to="/incidents" className="back-link"><ArrowLeft size={16} /> Back to incidents</Link>
      <div className="detail-heading">
        <div>
          <p className="eyebrow">INCIDENT DETAIL</p>
          <h1>{incident.title}</h1>
          <div className="detail-badges"><StatusBadge status={incident.status} /><SeverityBadge severity={incident.severity} /></div>
        </div>
        <span className="incident-id">ID: {incident._id}</span>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      {message && <div className="success-message" role="status">{message}</div>}
      <div className="detail-grid">
        <form className="content-card incident-form detail-edit-form" onSubmit={saveChanges}>
          <div className="card-heading"><div><h2>Incident information</h2><p>Update permitted fields and move through the incident lifecycle.</p></div></div>
          <label>
            Title
            <input value={title} onChange={(event) => setTitle(event.target.value)} minLength={5} maxLength={120} required />
          </label>
          <label>
            Description
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} minLength={10} maxLength={2000} rows={7} required />
          </label>
          <div className="detail-field-row">
            <label>
              Severity
              <select value={severity} onChange={(event) => setSeverity(event.target.value)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </label>
            <label>
              Status
              <select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value={incident.status}>{incident.status}</option>
                {choices.map((choice) => <option value={choice} key={choice}>{choice}</option>)}
              </select>
              <span className="field-hint">Only the next valid status is available.</span>
            </label>
          </div>
          <div className="form-actions">
            <button className="primary-button" type="submit" disabled={saving}>
              <Check size={16} /> {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
        <aside className="detail-sidebar">
          <section className="content-card metadata-card">
            <div className="card-heading"><div><h2>Assignment</h2><p>Incident ownership</p></div></div>
            <dl className="metadata-list">
              <div><dt>Created by</dt><dd>{formatIdentity(incident.createdBy)}</dd></div>
              <div><dt>Assigned to</dt><dd>{formatIdentity(incident.assignedTo)}</dd></div>
              <div><dt>Created</dt><dd>{formatDate(incident.createdAt)}</dd></div>
              <div><dt>Last updated</dt><dd>{formatDate(incident.updatedAt)}</dd></div>
            </dl>
          </section>
          {user?.role === 'admin' && (
            <form className="content-card assignment-form" onSubmit={assignIncident}>
              <div className="form-section-title"><UserRound size={17} /><h2>Assign engineer</h2></div>
              <p className="muted small-copy">Enter the Engineer’s account ID. The server verifies their role.</p>
              <label>
                Engineer user ID
                <input
                  value={assignee}
                  onChange={(event) => setAssignee(event.target.value)}
                  placeholder="24-character account ID"
                  pattern="[a-fA-F0-9]{24}"
                  title="Enter a 24-character MongoDB user ID"
                  required
                />
              </label>
              <button className="secondary-button full-width" type="submit" disabled={assigning}>
                {assigning ? 'Assigning…' : 'Assign incident'}
              </button>
            </form>
          )}
        </aside>
      </div>
    </section>
  )
}
