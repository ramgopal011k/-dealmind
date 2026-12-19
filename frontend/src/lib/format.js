export const STAGES = ['Discovery', 'Qualification', 'Proposal', 'Negotiation', 'Closed Won', 'Closed Lost']
export const STATUSES = ['New', 'On Track', 'At Risk', 'Stalled', 'Won', 'Lost']
export const STAGE_WEIGHTS = {
  Discovery: 0.1,
  Qualification: 0.25,
  Proposal: 0.5,
  Negotiation: 0.7,
  'Closed Won': 1,
  'Closed Lost': 0,
}
export const CLOSED_STAGES = ['Closed Won', 'Closed Lost']

export const pluralize = (count, singular, plural = `${singular}s`) =>
  `${count} ${count === 1 ? singular : plural}`

/** Revenue-weighted pipeline value using standard stage probabilities. */
export const weightedPipeline = (stages = []) =>
  stages.reduce((sum, s) => sum + (Number(s.value) || 0) * (STAGE_WEIGHTS[s.stage] ?? 0), 0)

/** Indian fiscal quarter label, e.g. Dec 2026 -> "Q3 FY27". */
export const fiscalQuarter = (date = new Date()) => {
  const month = date.getMonth() // 0 = Jan
  const fy = month >= 3 ? date.getFullYear() + 1 : date.getFullYear()
  const q = Math.floor(((month + 9) % 12) / 3) + 1
  return `Q${q} FY${String(fy).slice(-2)}`
}

/** Effective status shown in the UI: a high risk score flags an open deal At Risk. */
export const dealStatus = (deal) => {
  if (!deal) return ''
  if (CLOSED_STAGES.includes(deal.stage) || ['Won', 'Lost'].includes(deal.status)) {
    if (deal.status === 'Won') return 'Won'
    if (deal.status === 'Lost') return 'Lost'
    return deal.status
  }
  if (deal.riskLevel === 'High') return 'At Risk'
  return deal.status || 'New'
}

export const ownerName = (owner) => (owner && String(owner).trim()) || 'Unassigned'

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
  ({ call: 'Call', meeting: 'Meeting', email: 'Email', note: 'Note', demo: 'Demo', task: 'Task' })[String(type).toLowerCase()] ||
  type

/** Value at risk: open deals effectively marked At Risk. */
export const valueAtRisk = (deals = []) =>
  deals
    .filter((d) => !CLOSED_STAGES.includes(d.stage) && dealStatus(d) === 'At Risk')
    .reduce((sum, d) => sum + (Number(d.value) || 0), 0)

export const cx = (...parts) => parts.filter(Boolean).join(' ')
