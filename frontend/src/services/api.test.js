import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createApiHeaders,
  normalizeBriefing,
  normalizeDeal,
  normalizeDealDetail,
  normalizeInteraction,
  normalizeTask,
} from './api.js'

test('createApiHeaders sends Supabase access tokens as bearer credentials', () => {
  assert.deepEqual(createApiHeaders({ token: 'access-token', apiKey: '' }), {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: 'Bearer access-token',
  })
})

test('createApiHeaders omits authorization when no session token exists', () => {
  const headers = createApiHeaders({ token: null, apiKey: '' })
  assert.equal(headers.Authorization, undefined)
  assert.equal(headers.Accept, 'application/json')
})

test('normalizeTask maps the task contract to the UI shape', () => {
  const task = normalizeTask({
    id: 8,
    title: 'Send the proposal',
    description: 'Include pricing',
    deal_id: 3,
    due_date: '2026-12-19',
    status: 'open',
    created_at: '2026-12-18T10:00:00Z',
  })
  assert.deepEqual(task, {
    id: '8',
    title: 'Send the proposal',
    description: 'Include pricing',
    dealId: '3',
    dueDate: '2026-12-19',
    status: 'open',
    createdAt: '2026-12-18T10:00:00Z',
  })
})

test('normalizeTask keeps optional relations and dates empty and constrains status', () => {
  const task = normalizeTask({ id: 9, title: 'Call back', status: 'unexpected' })
  assert.equal(task.dealId, null)
  assert.equal(task.dueDate, null)
  assert.equal(task.status, 'open')
})

test('normalizeDeal keeps a zero health score and maps unknown owners to null', () => {
  const deal = normalizeDeal({
    id: 7,
    company_name: 'Acme',
    deal_value: '150000.50',
    stage: 'Proposal',
    status: 'At Risk',
    recorded_status: 'Open',
    risk_level: 'High',
    health_score: 0,
    owner_name: null,
  })
  assert.equal(deal.id, '7')
  assert.equal(deal.company, 'Acme')
  assert.equal(deal.value, 150000.5)
  assert.equal(deal.status, 'At Risk')
  assert.equal(deal.recordedStatus, 'Open')
  assert.equal(deal.riskLevel, 'High')
  assert.equal(deal.healthScore, 0)
  assert.equal(deal.owner, null)
})

test('normalizeDeal uses effective status when the backend does not derive one', () => {
  const deal = normalizeDeal({
    id: 1,
    company_name: 'Beta',
    deal_value: 10,
    stage: 'Discovery',
    status: 'On Track',
    risk_level: 'High',
  })
  assert.equal(deal.status, 'At Risk')
  assert.equal(deal.recordedStatus, 'On Track')
})

test('normalizeDealDetail keeps deal ids on concerns and objections', () => {
  const detail = normalizeDealDetail({
    id: 3,
    company_name: 'Acme',
    deal_value: 100,
    stage: 'Proposal',
    status: 'New',
    interactions: [{ id: 11, interaction_type: 'call', content: 'Security review is blocked' }],
    concerns: [{ id: 'concern-11', deal_id: 3, label: 'Security', source_interaction_ids: ['11'] }],
    objections: [{ id: 'objection-11', deal_id: 3, label: 'Not approved', source_interaction_ids: ['11'] }],
  })
  assert.equal(detail.interactions.length, 1)
  assert.equal(detail.interactions[0].id, '11')
  assert.equal(detail.concerns[0].dealId, '3')
  assert.equal(detail.concerns[0].sourceInteractionIds[0], '11')
  assert.equal(detail.objections[0].dealId, '3')
})

test('normalizeInteraction maps backend memory_status', () => {
  const interaction = normalizeInteraction({
    id: 4,
    deal_id: 3,
    interaction_type: 'email',
    title: 'Follow up',
    content: 'Sent pricing',
    timestamp: '2026-12-01T10:00:00Z',
    memory_status: 'pending',
  })
  assert.equal(interaction.id, '4')
  assert.equal(interaction.dealId, '3')
  assert.equal(interaction.type, 'email')
  assert.equal(interaction.memoryStatus, 'pending')
})

test('normalizeBriefing reads nested briefing envelopes and references', () => {
  const briefing = normalizeBriefing({
    briefing: {
      generated_at: '2026-12-19T10:00:00Z',
      risk_level: 'high',
      customer_overview: 'Overview text',
      previous_concerns: [{ label: 'Concern', source_interaction_ids: ['4'] }],
      unresolved_objections: [{ label: 'Objection', source_interaction_ids: ['4'] }],
      recent_developments: ['Postponed'],
      suggested_questions: ['What changed?'],
      recommendations: ['Send DPA'],
      references: [{ interaction_id: 4, quote: 'Exact quote', date: '2026-12-01T10:00:00Z', type: 'email' }],
    },
  })
  assert.equal(briefing.riskLevel, 'high')
  assert.equal(briefing.customerOverview, 'Overview text')
  assert.equal(briefing.unresolvedObjections[0].label, 'Objection')
  assert.equal(briefing.references[0].interactionId, '4')
  assert.equal(briefing.references[0].quote, 'Exact quote')
  assert.deepEqual(briefing.suggestedQuestions, ['What changed?'])
})
