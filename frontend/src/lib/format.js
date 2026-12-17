export const STAGES = ['Discovery', 'Qualification', 'Proposal', 'Negotiation', 'Closed Won', 'Closed Lost']
export const STATUSES = ['New', 'On Track', 'At Risk', 'Stalled', 'Won', 'Lost']

export const formatCurrency = (value, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number(value) || 0)

export const formatCompact = (value, currency = 'INR') => {
  const n = Number(value) || 0
  const symbol = currency === 'INR' ? '₹' : ''
  if (n >= 1e7) return `${symbol}${(n / 1e7).toFixed(2)} Cr`
  if (n >= 1e5) return `${symbol}${(n / 1e5).toFixed(2)} L`
  if (n >= 1e3) return `${symbol}${(n / 1e3).toFixed(0)}K`
  return `${symbol}${n}`
}

export const formatDate = (iso, opts = {}) => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', ...opts })
}

export const formatDateShort = (iso) => formatDate(iso, { year: undefined })

export const formatTime = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
}

export const formatRelative = (iso) => {
  if (!iso) return 'No activity'
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return 'No activity'
  const diff = Date.now() - then
  const mins = Math.round(diff / 6e4)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days === 1) return 'yesterday'
  if (days < 30) return `${days}d ago`
  const months = Math.round(days / 30)
  return `${months}mo ago`
}

export const statusTone = (status = '') => {
  const s = status.toLowerCase()
  if (s.includes('risk') || s.includes('lost')) return 'bad'
  if (s.includes('stall')) return 'warn'
  if (s.includes('won') || s.includes('track') || s.includes('healthy')) return 'good'
  if (s.includes('new')) return 'brand'
  return 'neutral'
}

export const stageTone = (stage = '') => {
  const s = stage.toLowerCase()
  if (s.includes('won')) return 'good'
  if (s.includes('lost')) return 'bad'
  if (s.includes('negoti')) return 'brand'
  if (s.includes('proposal')) return 'warn'
  return 'neutral'
}

export const severityTone = (sev = '') => {
  const s = sev.toLowerCase()
  if (s === 'critical' || s === 'high') return 'bad'
  if (s === 'medium') return 'warn'
  return 'neutral'
}

export const shortRef = (id = '') => {
  const str = String(id)
  if (/^INT-\d+$/i.test(str)) return str.toUpperCase()
  return str.length > 10 ? `${str.slice(0, 4).toUpperCase()}…${str.slice(-4).toUpperCase()}` : str.toUpperCase()
}

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || 'DM'

export const interactionLabel = (type = '') =>
  ({ call: 'Call', meeting: 'Meeting', email: 'Email', note: 'Note', demo: 'Demo', task: 'Task' })[type.toLowerCase()] ||
  type

export const cx = (...parts) => parts.filter(Boolean).join(' ')
