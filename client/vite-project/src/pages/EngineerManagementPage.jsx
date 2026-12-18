import { useEffect, useState } from 'react'
import { Check, Copy, UserPlus, Users } from 'lucide-react'
import { ErrorMessage, LoadingState } from '../components/IncidentUI'
import { getApiError } from '../lib/api'
import api from '../lib/api'

export default function EngineerManagementPage() {
  const [engineers, setEngineers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [copiedId, setCopiedId] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/admin/engineers')
      .then(({ data }) => {
        if (active) setEngineers(data.engineers)
      })
      .catch((loadError) => {
        if (active) setError(getApiError(loadError, 'Could not load Engineers.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  async function createEngineer(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSubmitting(true)
    try {
      const { data } = await api.post('/admin/engineers', {
        name: name.trim(),
        email: email.trim(),
        password,
      })
      setEngineers((current) => [...current, data.engineer].sort((a, b) => a.name.localeCompare(b.name)))
      setName('')
      setEmail('')
      setPassword('')
      setNotice(`Engineer account created for ${data.engineer.email}.`)
    } catch (createError) {
      setError(getApiError(createError, 'Could not create Engineer account.'))
    } finally {
      setSubmitting(false)
    }
  }

  async function copyId(id) {
    setError('')
    setNotice('')
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable.')
      await navigator.clipboard.writeText(id)
      setCopiedId(id)
      setNotice('Engineer ID copied to clipboard.')
      window.setTimeout(() => setCopiedId((current) => current === id ? '' : current), 1800)
    } catch {
      setError('Could not copy the ID. Select and copy it manually.')
    }
  }

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">TEAM ACCESS</p>
          <h1>Engineer management</h1>
          <p className="muted">Create Engineer accounts and copy their IDs for incident assignment.</p>
        </div>
        <span className="engineer-count"><Users size={16} /> {engineers.length} Engineers</span>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      {notice && <div className="success-message" role="status">{notice}</div>}

      <section className="content-card engineer-create-card">
        <div className="card-heading">
          <div><h2>Create Engineer</h2><p>New accounts are assigned the Engineer role automatically.</p></div>
          <span className="form-icon"><UserPlus size={18} /></span>
        </div>
        <form className="engineer-create-form" onSubmit={createEngineer}>
          <label>
            Name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              minLength={2}
              maxLength={100}
              placeholder="Engineer name"
              required
            />
          </label>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              maxLength={254}
              placeholder="engineer@company.com"
              required
            />
          </label>
          <label>
            Temporary password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              required
            />
          </label>
          <button type="submit" className="primary-button engineer-submit" disabled={submitting}>
            <UserPlus size={16} /> {submitting ? 'Creating…' : 'Create Engineer'}
          </button>
        </form>
      </section>

      <section className="content-card engineers-list-card">
        <div className="card-heading">
          <div><h2>Engineers</h2><p>Account IDs can be used to assign incidents.</p></div>
        </div>
        {loading ? <LoadingState label="Loading Engineer accounts…" /> : engineers.length ? (
          <div className="table-wrap">
            <table className="engineer-table">
              <thead>
                <tr><th>Name</th><th>Email</th><th>MongoDB ID</th><th><span className="visually-hidden">Actions</span></th></tr>
              </thead>
              <tbody>
                {engineers.map((engineer) => (
                  <tr key={engineer._id}>
                    <td><strong className="engineer-name">{engineer.name}</strong><span className="role-pill">Engineer</span></td>
                    <td>{engineer.email}</td>
                    <td><code className="engineer-id">{engineer._id}</code></td>
                    <td>
                      <button
                        type="button"
                        className={`copy-id-button${copiedId === engineer._id ? ' copy-success' : ''}`}
                        onClick={() => copyId(engineer._id)}
                        aria-label={`Copy ID for ${engineer.name}`}
                      >
                        {copiedId === engineer._id ? <Check size={15} /> : <Copy size={15} />}
                        {copiedId === engineer._id ? 'Copied' : 'Copy ID'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="engineer-empty">No Engineer accounts yet. Create the first account above.</div>
        )}
      </section>
    </section>
  )
}
