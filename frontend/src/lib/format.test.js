import test from 'node:test'
import assert from 'node:assert/strict'

import {
  dealStatus,
  fiscalQuarter,
  pluralize,
  valueAtRisk,
  weightedPipeline,
} from './format.js'

test('weightedPipeline weights stages by standard probabilities', () => {
  const stages = [
    { stage: 'Discovery', value: 1_000_000 },
    { stage: 'Negotiation', value: 500_000 },
    { stage: 'Closed Won', value: 200_000 },
    { stage: 'Closed Lost', value: 900_000 },
  ]
  assert.equal(weightedPipeline(stages), 100_000 + 350_000 + 200_000)
})

test('fiscalQuarter labels Indian fiscal quarters', () => {
  assert.equal(fiscalQuarter(new Date('2026-12-19T00:00:00Z')), 'Q3 FY27')
  assert.equal(fiscalQuarter(new Date('2026-04-01T00:00:00Z')), 'Q1 FY27')
  assert.equal(fiscalQuarter(new Date('2027-03-31T00:00:00Z')), 'Q4 FY27')
})

test('pluralize handles singular and plural', () => {
  assert.equal(pluralize(1, 'open objection'), '1 open objection')
  assert.equal(pluralize(2, 'open objection'), '2 open objections')
})

test('dealStatus derives At Risk from high risk without overwriting stored status', () => {
  const derived = { stage: 'Proposal', status: 'New', riskLevel: 'High' }
  assert.equal(dealStatus(derived), 'At Risk')
  assert.equal(derived.status, 'New')
  assert.equal(dealStatus({ stage: 'Closed Lost', status: 'Lost', riskLevel: 'High' }), 'Lost')
  assert.equal(dealStatus({ stage: 'Discovery', status: 'Stalled', riskLevel: null }), 'Stalled')
})

test('valueAtRisk sums open deals effectively at risk', () => {
  const deals = [
    { stage: 'Proposal', status: 'New', riskLevel: 'High', value: 100 },
    { stage: 'Proposal', status: 'At Risk', riskLevel: null, value: 50 },
    { stage: 'Closed Lost', status: 'At Risk', riskLevel: null, value: 999 },
    { stage: 'Discovery', status: 'New', riskLevel: 'Low', value: 25 },
  ]
  assert.equal(valueAtRisk(deals), 150)
})
