/**
 * Central API layer.
 *
 * Every network call in the app goes through this file. Components never build
 * URLs. The backend contract is documented in docs/API_CONTRACT.md.
 *
 * Modes
 *  - "live":  the backend answered the health probe; all calls hit the API.
 *  - "demo":  the backend is unreachable; clearly labelled fictional data is
 *             served from services/demo.js and persisted in localStorage.
 *
 * The mode is never switched silently: `subscribe` notifies the UI so a banner
 * can tell the user which source they are looking at.
 */

import { demo } from './demo'

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '')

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
  const candidates = [`${API_BASE}/api/health`, `${API_BASE}/health`]
  for (const url of candidates) {
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 1800)
      const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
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

async function request(path, { method = 'GET', body, timeout = 20000 } = {}) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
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
      const detail =
        (data && (data.detail || data.message || data.error)) || `Request failed with status ${res.status}`
      throw new ApiError(typeof detail === 'string' ? detail : JSON.stringify(detail), res.status, data)
    }
    return data
  } catch (err) {
    if (err instanceof ApiError) throw err
    if (err.name === 'AbortError') throw new ApiError('The request timed out. The backend did not respond in time.', 0)
    setMode('demo', `Lost connection to ${API_BASE}`)
    throw new ApiError(`Cannot reach the DealMind API at ${API_BASE}.`, 0)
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

export function normalizeDeal(raw = {}) {
  return {
    id: String(first(raw, 'id', 'deal_id', '_id', 'uuid') ?? ''),
    company: first(raw, 'company', 'company_name', 'name', 'account') ?? 'Untitled deal',
    value: Number(first(raw, 'value', 'deal_value', 'amount', 'value_inr') ?? 0),
    currency: first(raw, 'currency') ?? 'INR',
    stage: first(raw, 'stage', 'deal_stage') ?? 'Discovery',
    status: first(raw, 'status', 'deal_status') ?? 'New',
    owner: first(raw, 'owner', 'owner_name', 'assigned_to') ?? 'Unassigned',
    industry: first(raw, 'industry', 'sector') ?? '—',
    location: first(raw, 'location', 'region') ?? '—',
    employees: first(raw, 'employees', 'company_size') ?? '—',
    website: first(raw, 'website', 'domain') ?? '',
    summary: first(raw, 'summary', 'description', 'notes') ?? '',
    healthScore: Number(first(raw, 'healthScore', 'health_score') ?? 0) || null,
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

const normalizeConcern = (raw = {}) => ({
  id: String(first(raw, 'id', '_id') ?? ''),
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
  const deals = await getDeals()
  return { deals, concerns: [], objections: [], interactions: [] }
}
