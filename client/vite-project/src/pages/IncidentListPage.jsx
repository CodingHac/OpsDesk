import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Filter, Plus, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorMessage, IncidentTable, LoadingState } from '../components/IncidentUI'
import { getApiError } from '../lib/api'
import api from '../lib/api'

export default function IncidentListPage() {
  const [status, setStatus] = useState('')
  const [severity, setSeverity] = useState('')
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState({ incidents: [], pagination: { pages: 1, total: 0 } })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function loadIncidents() {
      try {
        const params = { page, limit: 20 }
        if (status) params.status = status
        if (severity) params.severity = severity
        if (appliedSearch) params.search = appliedSearch
        const { data } = await api.get('/incidents', { params })
        if (active) {
          setResult(data)
          setError('')
        }
      } catch (loadError) {
        if (active) setError(getApiError(loadError, 'Could not load incidents.'))
      } finally {
        if (active) setLoading(false)
      }
    }
    loadIncidents()
    return () => { active = false }
  }, [status, severity, appliedSearch, page])

  function applySearch(event) {
    event.preventDefault()
    setPage(1)
    setAppliedSearch(search.trim())
  }

  function changeFilter(setter) {
    return (event) => {
      setter(event.target.value)
      setPage(1)
    }
  }

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">INCIDENTS</p>
          <h1>Incident queue</h1>
          <p className="muted">Review and manage incidents visible to your account.</p>
        </div>
        <Link className="primary-button" to="/incidents/new"><Plus size={17} /> New incident</Link>
      </div>
      <div className="filter-bar">
        <span className="filter-label"><Filter size={16} /> Filters</span>
        <select aria-label="Filter by status" value={status} onChange={changeFilter(setStatus)}>
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="investigating">Investigating</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
        <select aria-label="Filter by severity" value={severity} onChange={changeFilter(setSeverity)}>
          <option value="">All severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <form className="search-form" onSubmit={applySearch}>
          <Search size={16} />
          <input
            aria-label="Search incidents"
            placeholder="Search incidents"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <button type="submit">Search</button>
        </form>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      <section className="content-card list-card">
        <div className="card-heading">
          <div><h2>All incidents</h2><p>{result.pagination?.total || 0} matching records</p></div>
        </div>
        {loading ? <LoadingState /> : result.incidents.length ? (
          <>
            <IncidentTable incidents={result.incidents} />
            <div className="pagination">
              <span>Page {result.pagination.page} of {Math.max(result.pagination.pages, 1)}</span>
              <div>
                <button
                  type="button"
                  className="pagination-button"
                  aria-label="Previous page"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                ><ChevronLeft size={17} /></button>
                <button
                  type="button"
                  className="pagination-button"
                  aria-label="Next page"
                  disabled={page >= result.pagination.pages}
                  onClick={() => setPage((current) => current + 1)}
                ><ChevronRight size={17} /></button>
              </div>
            </div>
          </>
        ) : (
          <EmptyState title="No matching incidents" message="Try changing the filters or create a new incident." />
        )}
      </section>
    </section>
  )
}
