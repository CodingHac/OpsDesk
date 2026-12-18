import { AlertCircle, ArrowDown, ArrowUp, Minus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDate, formatIdentity } from '../lib/formatters'

const severityIcons = {
  low: ArrowDown,
  medium: Minus,
  high: ArrowUp,
  critical: AlertCircle,
}

export function SeverityBadge({ severity = 'medium' }) {
  const Icon = severityIcons[severity] || Minus
  return (
    <span className={`severity-badge severity-${severity}`}>
      <Icon size={13} /> {severity}
    </span>
  )
}

export function StatusBadge({ status = 'open' }) {
  return <span className={`status-badge status-${status}`}>{status}</span>
}

export function IncidentTable({ incidents }) {
  return (
    <div className="table-wrap">
      <table className="incident-table">
        <thead>
          <tr>
            <th>Incident</th>
            <th>Severity</th>
            <th>Status</th>
            <th>Created by</th>
            <th>Assigned to</th>
            <th>Created</th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((incident) => (
            <tr key={incident._id}>
              <td>
                <Link className="incident-title-link" to={`/incidents/${incident._id}`}>
                  {incident.title}
                </Link>
                <span className="incident-description">{incident.description}</span>
              </td>
              <td><SeverityBadge severity={incident.severity} /></td>
              <td><StatusBadge status={incident.status} /></td>
              <td className="id-cell">{formatIdentity(incident.createdBy)}</td>
              <td className="id-cell">{formatIdentity(incident.assignedTo)}</td>
              <td>{formatDate(incident.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ErrorMessage({ children }) {
  if (!children) return null
  return <div className="error-message" role="alert">{children}</div>
}

export function LoadingState({ label = 'Loading incidents…' }) {
  return <div className="state-card" role="status">{label}</div>
}

export function EmptyState({ title, message }) {
  return (
    <div className="state-card empty-state">
      <span className="empty-mark"><AlertCircle size={19} /></span>
      <strong>{title}</strong>
      <span>{message}</span>
    </div>
  )
}
