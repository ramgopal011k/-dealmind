/**
 * Central API layer.
 *
 * Every network call in the app goes through this file. Components never build
 * URLs. The backend contract is documented in docs/API_CONTRACT.md.
 *
 * Modes
 *  - "live":  the backend answered the health probe; all calls hit the API.
 *  - "demo":  no backend is configured (or it is unreachable); clearly labelled
 *             fictional data is served from services/demo.js and kept in localStorage.
 *
 * The mode is never switched silently by a failed mutation: `subscribe` notifies
 * the UI so a chip/banner can tell the user which source they are looking at.
 */

import { demo } from './demo.js'

const env = import.meta.env ?? {}
const configuredBase = env.VITE_API_BASE_URL
// Without a configured backend, local development probes localhost:8000 while
// production builds go straight to the interactive demo (no scary error banner).
export const API_BASE = (
  configuredBase || (env.DEV ? 'http://localhost:8000' : '')
).replace(/\/$/, '')
const API_KEY = env.VITE_API_KEY || ''
let accessToken = null

export function setAccessToken(token) {
  accessToken = token || null
}

export function createApiHeaders({ token = accessToken, apiKey = API_KEY } = {}) {
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(apiKey ? { 'X-API-Key': apiKey } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

export class ApiError extends Error {
  constructor(message, status, detail) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

/* ------------------------------------------------------------ connection */

let mode = 'connecting' // connecting | live | demo
let reason = null
const listeners = new Set()

export const connection = {
  get mode() {
    return mode
  },
  get reason() {
    return reason
  },
  get baseUrl() {
    return API_BASE
  },
  /** True when a backend URL is configured/assumed, even if it is not reachable. */
  get configured() {
    return Boolean(API_BASE)
  },
  subscribe(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
}

function setMode(next, why = null) {
  if (mode === next && reason === why) return
  mode = next
  reason = why
  listeners.forEach((fn) => fn(mode, why))
}

/** One cheap request decides whether we talk to the backend or to demo data. */
export async function connect() {
  if (!API_BASE) {
    setMode('demo', null)
    return 'demo'
  }
  const candidates = [`${API_BASE}/api/health`, `${API_BASE}/health`]
  for (const url of candidates) {
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 1800)
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { Accept: 'application/json', ...(API_KEY ? { 'X-API-Key': API_KEY } : {}) },
      })
      clearTimeout(timer)
      if (res.ok) {
        setMode('live')
        return 'live'
      }
    } catch {
      /* try the next probe */
    }
  }
  setMode('demo', `No response from ${API_BASE}`)
  return 'demo'
}

/* --------------------------------------------------------------- request */

function describeError(data, status) {
  const detail = data?.detail ?? data?.message ?? data?.error
  if (typeof detail === 'string' && detail.trim()) return detail
  if (Array.isArray(detail)) {
    // FastAPI validation errors arrive as [{loc: ["body", "field"], msg: "..."}].
    const messages = detail
      .map((item) => {
        if (typeof item === 'string') return item
        const loc = Array.isArray(item?.loc)
          ? item.loc.filter((part) => part !== 'body' && part !== 'query' && part !== 'path').join('.')
          : ''
        const msg = item?.msg || 'Invalid value'
        return loc ? `${loc}: ${msg}` : msg
      })
      .filter(Boolean)
    if (messages.length) return messages.join('; ')
  }
  if (detail && typeof detail === 'object') return JSON.stringify(detail)
  if (typeof data === 'string' && data.trim() && data.length < 200) return data
  return `Request failed with status ${status}`
}

async function request(path, { method = 'GET', body, timeout = 20000 } = {}) {
  if (!API_BASE) throw new ApiError('No backend is configured for this build.', 0)
  if (!accessToken) {
    throw new ApiError('A valid Supabase session is required to access the live API. Please sign in again.', 401)
  }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: createApiHeaders(),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    })
    const text = await res.text()
    let data = null
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {
        data = text
      }
    }
    if (!res.ok) {
      throw new ApiError(describeError(data, res.status), res.status, data)
    }
    return data
  } catch (err) {
    if (err instanceof ApiError) throw err
    if (err.name === 'AbortError') {
      throw new ApiError('The request timed out. The backend did not respond in time.', 0)
    }
    // Network failures are reported to the caller. They do not silently swap
    // the data source underneath the user; connect() owns the mode decision.
    throw new ApiError('Cannot reach the DealMind API. Check your connection and try again.', 0)
  } finally {
    clearTimeout(timer)
  }
}

/* ---------------------------------------------------------- normalisation */

const arr = (data, ...keys) => {
  if (Array.isArray(data)) return data
  for (const k of keys) if (Array.isArray(data?.[k])) return data[k]
  if (Array.isArray(data?.data)) return data.data
  return []
}

const first = (obj, ...keys) => {
  for (const k of keys) if (obj?.[k] !== undefined && obj?.[k] !== null) return obj[k]
  return undefined
}

const CLOSED_STAGES = ['Closed Won', 'Closed Lost']

export function normalizeDeal(raw = {}) {
  const stage = first(raw, 'stage', 'deal_stage') ?? 'Discovery'
  const recordedStatus = first(raw, 'recordedStatus', 'recorded_status') ?? first(raw, 'status', 'deal_status') ?? 'New'
  const riskLevel = first(raw, 'riskLevel', 'risk_level') ?? null
  const derivedAtRisk =
    !CLOSED_STAGES.includes(stage) &&
    riskLevel === 'High' &&
    !['Won', 'Lost'].includes(recordedStatus)
  const rawHealth = first(raw, 'healthScore', 'health_score')
  const numericHealth = rawHealth === undefined || rawHealth === null || rawHealth === '' ? NaN : Number(rawHealth)
  const owner = first(raw, 'owner', 'owner_name', 'assigned_to')
  return {
    id: String(first(raw, 'id', 'deal_id', '_id', 'uuid') ?? ''),
    company: first(raw, 'company', 'company_name', 'name', 'account') ?? 'Untitled deal',
    value: Number(first(raw, 'value', 'deal_value', 'amount', 'value_inr') ?? 0),
    currency: first(raw, 'currency') ?? 'INR',
    stage,
    // Effective status shown in the UI. `recordedStatus` is the stored value.
    status: derivedAtRisk ? 'At Risk' : recordedStatus,
    recordedStatus,
    riskLevel,
    owner: owner === undefined || owner === null || String(owner).trim() === '' ? null : String(owner),
    industry: first(raw, 'industry', 'sector') ?? '—',
    location: first(raw, 'location', 'region') ?? '—',
    employees: first(raw, 'employees', 'company_size') ?? '—',
    website: first(raw, 'website', 'domain') ?? '',
    summary: first(raw, 'summary', 'description', 'notes') ?? '',
    // 0 is a valid score. Only a missing or non-numeric value means "not scored".
    healthScore: Number.isFinite(numericHealth) ? numericHealth : null,
    createdAt: first(raw, 'createdAt', 'created_at') ?? null,
    lastInteractionAt:
      first(raw, 'lastInteractionAt', 'last_interaction_at', 'last_activity_at', 'updated_at') ?? null,
    interactionCount: Number(first(raw, 'interactionCount', 'interaction_count') ?? 0),
    openObjections: Number(first(raw, 'openObjections', 'open_objections') ?? 0),
    openConcerns: Number(first(raw, 'openConcerns', 'open_concerns') ?? 0),
  }
}

export function normalizeInteraction(raw = {}) {
  return {
    id: String(first(raw, 'id', 'interaction_id', '_id') ?? ''),
    dealId: String(first(raw, 'dealId', 'deal_id') ?? ''),
    type: (first(raw, 'type', 'interaction_type', 'kind') ?? 'note').toLowerCase(),
    date: first(raw, 'date', 'occurred_at', 'created_at', 'timestamp') ?? new Date().toISOString(),
    title: first(raw, 'title', 'subject') ?? '',
    content: first(raw, 'content', 'notes', 'summary', 'body', 'text') ?? '',
    author: first(raw, 'author', 'created_by', 'user') ?? '',
    duration: first(raw, 'duration', 'duration_minutes') ?? null,
    tags: first(raw, 'tags') ?? [],
    memoryStatus: (first(raw, 'memoryStatus', 'memory_status', 'sync_status') ?? 'synced').toLowerCase(),
    company: first(raw, 'company', 'company_name') ?? null,
  }
}

export function normalizeTask(raw = {}) {
  const dealId = raw.dealId ?? raw.deal_id ?? null
  const dueDate = raw.dueDate ?? raw.due_date ?? null
  return {
    id: String(first(raw, 'id', 'task_id', '_id') ?? ''),
    title: first(raw, 'title') ?? '',
    description: first(raw, 'description') ?? '',
    dealId: dealId === null || dealId === '' ? null : String(dealId),
    dueDate: dueDate || null,
    status: first(raw, 'status') === 'done' ? 'done' : 'open',
    createdAt: first(raw, 'createdAt', 'created_at') ?? null,
  }
}

const normalizeConcern = (raw = {}) => ({
  id: String(first(raw, 'id', '_id') ?? ''),
  dealId: String(first(raw, 'dealId', 'deal_id') ?? ''),
  label: first(raw, 'label', 'title', 'concern', 'text') ?? '',
  detail: first(raw, 'detail', 'description', 'summary') ?? '',
  category: first(raw, 'category', 'type') ?? 'general',
  severity: (first(raw, 'severity', 'level') ?? 'medium').toLowerCase(),
  status: (first(raw, 'status') ?? 'open').toLowerCase(),
  raisedAt: first(raw, 'raisedAt', 'raised_at', 'created_at') ?? null,
  sourceInteractionIds: first(raw, 'sourceInteractionIds', 'source_interaction_ids', 'evidence') ?? [],
})

const normalizeObjection = (raw = {}) => ({
  id: String(first(raw, 'id', '_id') ?? ''),
  dealId: String(first(raw, 'dealId', 'deal_id') ?? ''),
  label: first(raw, 'label', 'title', 'objection', 'text') ?? '',
  status: (first(raw, 'status') ?? 'open').toLowerCase(),
  raisedAt: first(raw, 'raisedAt', 'raised_at', 'created_at') ?? null,
  owner: first(raw, 'owner', 'owner_name') ?? '',
  sourceInteractionIds: first(raw, 'sourceInteractionIds', 'source_interaction_ids', 'evidence') ?? [],
})

export function normalizeDealDetail(raw = {}) {
  return {
    ...normalizeDeal(raw),
    interactions: arr(raw, 'interactions', 'timeline').map(normalizeInteraction),
    concerns: arr(raw, 'concerns', 'customer_concerns').map(normalizeConcern),
    objections: arr(raw, 'objections', 'unresolved_objections').map(normalizeObjection),
  }
}

export function normalizeBriefing(raw = {}) {
  const r = raw.briefing ?? raw.data ?? raw
  return {
    generatedAt: first(r, 'generatedAt', 'generated_at') ?? new Date().toISOString(),
    riskLevel: first(r, 'riskLevel', 'risk_level') ?? null,
    headline: first(r, 'headline', 'title', 'summary') ?? '',
    customerOverview: first(r, 'customerOverview', 'customer_overview', 'overview') ?? '',
    previousConcerns: (first(r, 'previousConcerns', 'previous_concerns', 'concerns') ?? []).map((c) =>
      typeof c === 'string'
        ? { label: c, detail: '', sourceInteractionIds: [] }
        : {
            id: first(c, 'id', '_id') ?? '',
            label: first(c, 'label', 'title', 'concern') ?? '',
            detail: first(c, 'detail', 'description') ?? '',
            severity: first(c, 'severity') ?? 'medium',
            status: first(c, 'status') ?? 'open',
            sourceInteractionIds: first(c, 'sourceInteractionIds', 'source_interaction_ids') ?? [],
          },
    ),
    recentDevelopments: (first(r, 'recentDevelopments', 'recent_developments', 'developments') ?? []).map(
      (d) => (typeof d === 'string' ? d : first(d, 'text', 'summary', 'label') ?? ''),
    ),
    unresolvedObjections: (first(r, 'unresolvedObjections', 'unresolved_objections', 'objections') ?? []).map(
      (o) =>
        typeof o === 'string'
          ? { label: o, sourceInteractionIds: [] }
          : {
              id: first(o, 'id', '_id') ?? '',
              label: first(o, 'label', 'title', 'objection') ?? '',
              sourceInteractionIds: first(o, 'sourceInteractionIds', 'source_interaction_ids') ?? [],
            },
    ),
    suggestedQuestions: first(r, 'suggestedQuestions', 'suggested_questions', 'questions') ?? [],
    recommendations: first(r, 'recommendations', 'actions') ?? [],
    references: (first(r, 'references', 'supportingInteractions', 'evidence') ?? []).map((ref) => {
      if (typeof ref === 'string') return { interactionId: ref, quote: '', date: null, type: null }
      return {
        interactionId: String(first(ref, 'interactionId', 'interaction_id', 'id') ?? ''),
        quote: first(ref, 'quote', 'snippet', 'content') ?? '',
        date: first(ref, 'date', 'occurred_at') ?? null,
        type: first(ref, 'type') ?? null,
      }
    }),
  }
}

function normalizeAnswer(raw = {}) {
  const r = raw.data ?? raw
  return {
    answer: first(r, 'answer', 'response', 'text', 'message', 'content') ?? '',
    evidence: (first(r, 'evidence', 'sources', 'citations', 'supportingInteractions') ?? []).map((e) => {
      if (typeof e === 'string') return { interactionId: e, snippet: '', date: null, type: null }
      return {
        interactionId: String(first(e, 'interactionId', 'interaction_id', 'id') ?? ''),
        snippet: first(e, 'snippet', 'quote', 'content', 'text') ?? '',
        date: first(e, 'date', 'occurred_at') ?? null,
        type: first(e, 'type') ?? null,
      }
    }),
    confidence: first(r, 'confidence') ?? null,
  }
}

/* ------------------------------------------------------------- endpoints */

const qs = (params = {}) => {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') search.set(k, v)
  })
  const str = search.toString()
  return str ? `?${str}` : ''
}

export async function getDashboard() {
  if (mode !== 'live') return demo.dashboard()
  const data = await request('/api/dashboard')
  const metricsRaw = data.metrics ?? data.stats ?? data
  const deals = arr(data, 'deals', 'recentDeals', 'recent_deals').map(normalizeDeal)
  return {
    metrics: {
      totalDeals: Number(first(metricsRaw, 'totalDeals', 'total_deals', 'total') ?? deals.length),
      pipelineValue: Number(first(metricsRaw, 'pipelineValue', 'pipeline_value', 'pipeline') ?? 0),
      atRiskDeals: Number(first(metricsRaw, 'atRiskDeals', 'at_risk_deals', 'at_risk') ?? 0),
      recentActivity: Number(first(metricsRaw, 'recentActivity', 'recent_activity', 'activity') ?? 0),
      wonValue: Number(first(metricsRaw, 'wonValue', 'won_value') ?? 0),
    },
    deals,
    interactions: arr(data, 'interactions', 'recentInteractions', 'recent_interactions').map(
      normalizeInteraction,
    ),
    pipeline: arr(data, 'pipeline', 'stages').map((s) => ({
      stage: first(s, 'stage', 'name') ?? '',
      count: Number(first(s, 'count', 'deals') ?? 0),
      value: Number(first(s, 'value', 'total') ?? 0),
    })),
  }
}

export async function getDeals({ search = '' } = {}) {
  if (mode !== 'live') return demo.listDeals({ search })
  const data = await request(`/api/deals${qs({ search })}`)
  return arr(data, 'deals', 'items', 'results').map(normalizeDeal)
}

export async function getDeal(id) {
  if (mode !== 'live') return demo.getDeal(id)
  const data = await request(`/api/deals/${encodeURIComponent(id)}`)
  return normalizeDealDetail(data.deal ?? data.data ?? data)
}

export async function createDeal(payload) {
  if (mode !== 'live') return demo.createDeal(payload)
  const body = {
    company: payload.company,
    value: Number(payload.value),
    stage: payload.stage,
    status: payload.status,
  }
  const data = await request('/api/deals', { method: 'POST', body })
  return normalizeDeal(data.deal ?? data.data ?? data)
}

export async function importDeals(deals) {
  if (mode !== 'live') return demo.importDeals(deals)
  const body = {
    deals: deals.map((deal) => ({
      company: deal.company,
      value: Number(deal.value),
      stage: deal.stage,
      status: deal.status,
    })),
  }
  const data = await request('/api/deals/import', { method: 'POST', body })
  return arr(data, 'deals', 'items', 'results').map(normalizeDeal)
}

export async function updateDeal(id, payload) {
  if (mode !== 'live') return demo.updateDeal(id, payload)
  const body = {}
  if (payload.company !== undefined) body.company = payload.company
  if (payload.value !== undefined) body.value = Number(payload.value)
  if (payload.stage !== undefined) body.stage = payload.stage
  if (payload.status !== undefined) body.status = payload.status
  const data = await request(`/api/deals/${encodeURIComponent(id)}`, { method: 'PATCH', body })
  return normalizeDealDetail(data.deal ?? data.data ?? data)
}

export async function deleteDeal(id) {
  if (mode !== 'live') return demo.deleteDeal(id)
  await request(`/api/deals/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function getTasks() {
  if (mode !== 'live') return demo.listTasks()
  const data = await request('/api/tasks')
  return arr(data, 'tasks', 'items', 'results').map(normalizeTask)
}

export async function createTask(payload) {
  if (mode !== 'live') return demo.createTask(payload)
  const body = { title: payload.title }
  if (payload.description) body.description = payload.description
  if (payload.dealId) body.deal_id = payload.dealId
  if (payload.dueDate) body.due_date = payload.dueDate
  const data = await request('/api/tasks', { method: 'POST', body })
  return normalizeTask(data.task ?? data.data ?? data)
}

export async function updateTask(id, payload) {
  if (mode !== 'live') return demo.updateTask(id, payload)
  const body = {}
  if (payload.title !== undefined) body.title = payload.title
  if (payload.description !== undefined) body.description = payload.description
  if (payload.dealId !== undefined) body.deal_id = payload.dealId
  if (payload.dueDate !== undefined) body.due_date = payload.dueDate
  if (payload.status !== undefined) body.status = payload.status
  const data = await request(`/api/tasks/${encodeURIComponent(id)}`, { method: 'PATCH', body })
  return normalizeTask(data.task ?? data.data ?? data)
}

export async function deleteTask(id) {
  if (mode !== 'live') return demo.deleteTask(id)
  await request(`/api/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function getInteractions(dealId) {
  if (mode !== 'live') {
    const deal = await demo.getDeal(dealId)
    return deal.interactions
  }
  const data = await request(`/api/deals/${encodeURIComponent(dealId)}/interactions`)
  return arr(data, 'interactions', 'items', 'timeline').map(normalizeInteraction)
}

export async function addInteraction(dealId, payload) {
  if (mode !== 'live') return demo.addInteraction(dealId, payload)
  const data = await request(`/api/deals/${encodeURIComponent(dealId)}/interactions`, {
    method: 'POST',
    body: {
      type: payload.type,
      title: payload.title,
      content: payload.content,
    },
  })
  return normalizeInteraction(data.interaction ?? data.data ?? data)
}

export async function updateInteraction(dealId, interactionId, payload) {
  if (mode !== 'live') return demo.updateInteraction(dealId, interactionId, payload)
  const body = {}
  if (payload.type !== undefined) body.type = payload.type
  if (payload.title !== undefined) body.title = payload.title
  if (payload.content !== undefined) body.content = payload.content
  const data = await request(
    `/api/deals/${encodeURIComponent(dealId)}/interactions/${encodeURIComponent(interactionId)}`,
    { method: 'PATCH', body },
  )
  return normalizeInteraction(data.interaction ?? data.data ?? data)
}

export async function deleteInteraction(dealId, interactionId) {
  if (mode !== 'live') return demo.deleteInteraction(dealId, interactionId)
  await request(
    `/api/deals/${encodeURIComponent(dealId)}/interactions/${encodeURIComponent(interactionId)}`,
    { method: 'DELETE' },
  )
}

export async function generateBriefing(dealId) {
  if (mode !== 'live') return demo.briefing(dealId)
  const data = await request(`/api/deals/${encodeURIComponent(dealId)}/briefing`, { method: 'POST' })
  return normalizeBriefing(data)
}

export async function askDealMind(dealId, question) {
  if (mode !== 'live') return demo.ask(dealId, question)
  const data = await request(`/api/deals/${encodeURIComponent(dealId)}/ask`, {
    method: 'POST',
    body: { question },
  })
  return normalizeAnswer(data)
}

/** Portfolio-level view for /intelligence. */
export async function getIntelligence() {
  if (mode !== 'live') return demo.intelligence()
  try {
    const data = await request('/api/intelligence')
    return {
      deals: arr(data, 'deals').map(normalizeDeal),
      concerns: arr(data, 'concerns').map(normalizeConcern),
      objections: arr(data, 'objections').map(normalizeObjection),
      interactions: arr(data, 'interactions').map(normalizeInteraction),
      incomplete: false,
    }
  } catch (err) {
    // Older backends do not expose /api/intelligence yet: still show the deals
    // and mark the signal sections as unavailable rather than blanking the page.
    if (err instanceof ApiError && err.status === 404) {
      const deals = await getDeals()
      return { deals, concerns: [], objections: [], interactions: [], incomplete: true }
    }
    throw err
  }
}
