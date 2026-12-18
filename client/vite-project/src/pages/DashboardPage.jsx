import { useEffect, useState } from 'react'
import { Activity, AlertTriangle, ArrowRight, CheckCircle2, CircleDot, Plus, Siren } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorMessage, IncidentTable, LoadingState } from '../components/IncidentUI'
import useAuth from '../context/useAuth'
import { getApiError } from '../lib/api'
import api from '../lib/api'

const statusTiles = [
  { key: 'open', label: 'Open', icon: CircleDot },
  { key: 'investigating', label: 'Investigating', icon: Activity },
  { key: 'resolved', label: 'Resolved', icon: CheckCircle2 },
  { key: 'closed', label: 'Closed', icon: CheckCircle2 },
]
const severityTiles = [
  { key: 'critical', label: 'Critical', icon: Siren },
  { key: 'high', label: 'High', icon: AlertTriangle },
  { key: 'medium', label: 'Medium', icon: Activity },
  { key: 'low', label: 'Low', icon: CircleDot },
]

export default function DashboardPage() {
  const { user } = useAuth()
  const [incidents, setIncidents] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function loadDashboard() {
      try {
        const first = await api.get('/incidents', { params: { page: 1, limit: 100 } })
        const all = [...first.data.incidents]
        const pages = first.data.pagination?.pages || 1
        for (let page = 2; page <= pages; page += 1) {
          const next = await api.get('/incidents', { params: { page, limit: 100 } })
          all.push(...next.data.incidents)
        }
        if (active) {
          setIncidents(all)
          setTotal(first.data.pagination?.total ?? all.length)
        }
      } catch (loadError) {
        if (active) setError(getApiError(loadError, 'Could not load dashboard incidents.'))
      } finally {
        if (active) setLoading(false)
      }
    }
    loadDashboard()
    return () => { active = false }
  }, [])

  const statusCounts = Object.fromEntries(statusTiles.map(({ key }) => [
    key,
    incidents.filter((incident) => incident.status === key).length,
  ]))
  const severityCounts = Object.fromEntries(severityTiles.map(({ key }) => [
    key,
    incidents.filter((incident) => incident.severity === key).length,
  ]))
  const recent = [...incidents]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5)

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>Good to have you, {user?.name?.split(' ')[0] || 'there'}</h1>
          <p className="muted">Here’s the current picture across your visible incidents.</p>
        </div>
        <Link className="primary-button" to="/incidents/new"><Plus size={17} /> New incident</Link>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      {loading ? <LoadingState label="Loading your incident overview…" /> : (
        <>
          <section className="summary-section">
            <div className="summary-heading"><h2>Incident status</h2><span>{total} visible</span></div>
            <div className="metric-grid">
              {statusTiles.map(({ key, label, icon: Icon }) => (
                <article className={`metric-card metric-${key}`} key={key}>
                  <span className="metric-icon"><Icon size={17} /></span>
                  <span className="metric-label">{label}</span>
                  <strong>{statusCounts[key] || 0}</strong>
                </article>
              ))}
            </div>
          </section>
          <section className="summary-section">
            <div className="summary-heading"><h2>By severity</h2><span>All active and resolved</span></div>
            <div className="metric-grid severity-grid">
              {severityTiles.map(({ key, label, icon: Icon }) => (
                <article className={`metric-card severity-metric severity-${key}`} key={key}>
                  <span className="metric-icon"><Icon size={16} /></span>
                  <span className="metric-label">{label}</span>
                  <strong>{severityCounts[key] || 0}</strong>
                </article>
              ))}
            </div>
          </section>
          <section className="content-card">
            <div className="card-heading">
              <div><h2>Recent incidents</h2><p>Latest activity visible to your account</p></div>
              <Link className="text-link" to="/incidents">View all <ArrowRight size={15} /></Link>
            </div>
            {recent.length
              ? <IncidentTable incidents={recent} />
              : <EmptyState title="No incidents yet" message="Create an incident to start tracking work." />}
          </section>
        </>
      )}
    </section>
  )
}
