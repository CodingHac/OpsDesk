export function formatIdentity(value) {
  if (!value) return '—'
  if (typeof value === 'object') return value.name || value.email || value._id || '—'
  return value
}

export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
