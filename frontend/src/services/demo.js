/**
 * Demo data + a local "AI" engine.
 *
 * Used only when the backend API is unreachable. Everything the UI shows from
 * this file is clearly labelled as demo data in the interface. Mutations
 * Mutations persist to localStorage so the demo survives a refresh.
 */

const STORAGE_KEY = 'dealmind.demo.v4'

const iso = (daysAgo, hour = 10, minute = 0) => {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

const dateOffset = (days) => {
  const date = new Date()
  date.setDate(date.getDate() + days)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const money = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)

const seed = () => ({
  deals: [
    {
      id: 'deal-acme',
      company: 'Acme Technologies',
      value: 1500000,
      currency: 'INR',
      stage: 'Proposal',
      status: 'At Risk',
      owner: 'Rhea Kapoor',
      industry: 'Enterprise SaaS',
      location: 'Bengaluru, IN',
      employees: '480 employees',
      website: 'acmetech.in',
      createdAt: iso(64),
      healthScore: 42,
      summary:
        'Security review and a Q1 budget freeze are holding up a ₹15,00,000 proposal. Champion is warm but procurement will not move without compliance evidence.',
    },
    {
      id: 'deal-northwind',
      company: 'Northwind Logistics',
      value: 2250000,
      currency: 'INR',
      stage: 'Negotiation',
      status: 'On Track',
      owner: 'Rhea Kapoor',
      industry: 'Logistics',
      location: 'Pune, IN',
      employees: '1,900 employees',
      website: 'northwind.co.in',
      createdAt: iso(88),
      healthScore: 78,
      summary:
        'Legal is reviewing redlines. Multi-year term agreed verbally; waiting on a signature from the CFO.',
    },
    {
      id: 'deal-vertex',
      company: 'Vertex Health',
      value: 980000,
      currency: 'INR',
      stage: 'Discovery',
      status: 'At Risk',
      owner: 'Arjun Mehta',
      industry: 'Healthcare',
      location: 'Hyderabad, IN',
      employees: '620 employees',
      website: 'vertexhealth.in',
      createdAt: iso(31),
      healthScore: 34,
      summary:
        'Original champion moved teams. No active executive sponsor and the security questionnaire is unanswered.',
    },
    {
      id: 'deal-lumen',
      company: 'Lumen Retail Group',
      value: 3100000,
      currency: 'INR',
      stage: 'Negotiation',
      status: 'On Track',
      owner: 'Rhea Kapoor',
      industry: 'Retail',
      location: 'Mumbai, IN',
      employees: '6,400 employees',
      website: 'lumenretail.com',
      createdAt: iso(102),
      healthScore: 84,
      summary:
        'Pilot converted 3 of 5 regional teams. Commercials agreed in principle; rollout sequencing is the last open item.',
    },
    {
      id: 'deal-kestrel',
      company: 'Kestrel Financial',
      value: 1840000,
      currency: 'INR',
      stage: 'Proposal',
      status: 'Stalled',
      owner: 'Dev Sharma',
      industry: 'Financial Services',
      location: 'Gurugram, IN',
      employees: '2,300 employees',
      website: 'kestrelfin.com',
      createdAt: iso(57),
      healthScore: 51,
      summary:
        'Proposal sent three weeks ago, no response. Buying committee asked for a data-processing agreement and went quiet.',
    },
    {
      id: 'deal-halcyon',
      company: 'Halcyon Energy',
      value: 1275000,
      currency: 'INR',
      stage: 'Proposal',
      status: 'At Risk',
      owner: 'Arjun Mehta',
      industry: 'Energy',
      location: 'Ahmedabad, IN',
      employees: '3,100 employees',
      website: 'halcyonenergy.in',
      createdAt: iso(46),
      healthScore: 46,
      summary:
        'Compressed renewal cycle. Buyer wants a per-site price but the proposal is seat-based.',
    },
    {
      id: 'deal-orbit',
      company: 'Orbit Manufacturing',
      value: 650000,
      currency: 'INR',
      stage: 'Closed Won',
      status: 'Won',
      owner: 'Dev Sharma',
      industry: 'Manufacturing',
      location: 'Coimbatore, IN',
      employees: '840 employees',
      website: 'orbitmfg.in',
      createdAt: iso(74),
      healthScore: 92,
      summary: 'Signed 12-month contract. Onboarding starts next week.',
    },
    {
      id: 'deal-saffron',
      company: 'Saffron Media',
      value: 420000,
      currency: 'INR',
      stage: 'Discovery',
      status: 'New',
      owner: 'Dev Sharma',
      industry: 'Media',
      location: 'New Delhi, IN',
      employees: '210 employees',
      website: 'saffronmedia.in',
      createdAt: iso(9),
      healthScore: 60,
      summary: 'Inbound from a webinar. First discovery call booked for next week.',
    },
    {
      id: 'deal-meridian',
      company: 'Meridian Motors',
      value: 860000,
      currency: 'INR',
      stage: 'Qualification',
      status: 'On Track',
      owner: 'Rhea Kapoor',
      industry: 'Automotive',
      location: 'Chennai, IN',
      employees: '4,200 employees',
      website: 'meridianmotors.in',
      createdAt: iso(18),
      healthScore: 68,
      summary:
        'Qualified on a 1,200-seat after-sales pilot. Waiting on the dealer-network data owner to confirm scope.',
    },
    {
      id: 'deal-pelican',
      company: 'Pelican Air',
      value: 540000,
      currency: 'INR',
      stage: 'Closed Lost',
      status: 'Lost',
      owner: 'Dev Sharma',
      industry: 'Aviation',
      location: 'Kochi, IN',
      employees: '950 employees',
      website: 'pelicanair.in',
      createdAt: iso(120),
      healthScore: 22,
      summary: 'Lost to the incumbent on a bundled renewal. Revisit after their contract ends in October.',
    },
  ],

  tasks: [
    {
      id: 'task-acme-security',
      title: 'Send the security questionnaire',
      description: 'Share the completed SIG Lite and compliance evidence with Sandeep.',
      deal_id: 'deal-acme',
      due_date: dateOffset(-1),
      status: 'open',
      created_at: iso(2),
    },
    {
      id: 'task-northwind-redlines',
      title: 'Check in on contract redlines',
      description: 'Ask legal whether the revised terms are ready for review.',
      deal_id: 'deal-northwind',
      due_date: dateOffset(0),
      status: 'open',
      created_at: iso(1),
    },
    {
      id: 'task-saffron-discovery',
      title: 'Prepare discovery questions',
      description: 'Tailor the first-call agenda to Saffron’s renewal process.',
      deal_id: 'deal-saffron',
      due_date: dateOffset(3),
      status: 'open',
      created_at: iso(0),
    },
    {
      id: 'task-meridian-complete',
      title: 'Confirm pilot scope',
      description: 'The dealer-network data owner confirmed the initial scope.',
      deal_id: 'deal-meridian',
      due_date: null,
      status: 'done',
      created_at: iso(4),
    },
  ],

  interactions: [
    {
      id: 'INT-1041',
      dealId: 'deal-acme',
      type: 'call',
      date: iso(50, 11),
      duration: 42,
      author: 'Rhea Kapoor',
      title: 'Discovery call — Priya Nair, Sandeep Rao',
      content:
        'Priya Nair (VP Engineering) and Sandeep Rao (Security Lead) walked through the current renewal process. 60 engineers, renewals tracked in spreadsheets; three renewals were missed last quarter. Priya wants a single view of renewal risk and an owner for every account. Sandeep joined late and asked whether customer data ever leaves our environment.',
      memoryStatus: 'synced',
      tags: ['discovery', 'security'],
    },
    {
      id: 'INT-1042',
      dealId: 'deal-acme',
      type: 'email',
      date: iso(41, 16),
      author: 'Rhea Kapoor',
      title: 'Security questionnaire (SIG Lite) received',
      content:
        'Sandeep sent back the SIG Lite questionnaire. Two hard requirements: data residency must be in India (Mumbai region), and we must provide SOC 2 Type II plus ISO 27001 evidence before their legal review. He also asked for the latest third-party penetration test summary and the sub-processor list.',
      memoryStatus: 'synced',
      tags: ['security', 'compliance'],
    },
    {
      id: 'INT-1043',
      dealId: 'deal-acme',
      type: 'meeting',
      date: iso(33, 15),
      duration: 35,
      author: 'Rhea Kapoor',
      title: 'Solution demo — procurement joined',
      content:
        'Demoed renewal risk scoring and the account timeline. Priya reacted well to the risk score. Procurement (Nikhil Shetty) asked for a 12-month termination-for-convenience clause and said any AI feature that trains on their data is a blocker. We confirmed no training on customer data.',
      memoryStatus: 'synced',
      tags: ['demo', 'procurement', 'legal'],
    },
    {
      id: 'INT-1044',
      dealId: 'deal-acme',
      type: 'note',
      date: iso(26, 9),
      author: 'Rhea Kapoor',
      title: 'Security review stalled',
      content:
        'Followed up with Sandeep. Legal will not start review until the pen-test summary and DPA redlines are in his inbox. He is the single gate for compliance sign-off — no workaround. DPA redlines still with our legal team.',
      memoryStatus: 'synced',
      tags: ['security', 'blocker'],
    },
    {
      id: 'INT-1045',
      dealId: 'deal-acme',
      type: 'call',
      date: iso(15, 17),
      duration: 18,
      author: 'Rhea Kapoor',
      title: 'Priya: purchase postponed to Q1 FY27',
      content:
        'Priya called to say new vendor spend is frozen until the Q1 FY27 budget is approved in February. She wants to revisit the purchase then but does not want to lose the evaluation. She asked whether a small pilot could be carved out of the current budget.',
      memoryStatus: 'synced',
      tags: ['budget', 'postponement'],
    },
    {
      id: 'INT-1046',
      dealId: 'deal-acme',
      type: 'email',
      date: iso(6, 12),
      author: 'Rhea Kapoor',
      title: 'Champion confirms a 10-seat pilot path',
      content:
        'Priya confirmed a 10-seat pilot could be approved from the existing budget if we can show a 6-week ROI model and a fixed scope. She needs the one-pager before her 18 Dec budget review with the CFO.',
      memoryStatus: 'pending',
      tags: ['pilot', 'champion', 'budget'],
    },
    {
      id: 'INT-1047',
      dealId: 'deal-acme',
      type: 'note',
      date: iso(2, 18),
      author: 'Rhea Kapoor',
      title: 'Internal — Q4 board coverage',
      content:
        'CFO wants pipeline coverage for the Q4 board deck. Acme is the only path to keeping this logo this quarter. If the pilot does not start in December it slips to FY27 and coverage drops below 3x.',
      memoryStatus: 'failed',
      tags: ['internal', 'forecast'],
    },

    {
      id: 'INT-2011',
      dealId: 'deal-northwind',
      type: 'meeting',
      date: iso(12, 14),
      duration: 50,
      author: 'Rhea Kapoor',
      title: 'Redline review with legal',
      content:
        'Northwind legal accepted the liability cap and the 3-year term. Two open points: payment terms (they want net-60) and a mutual audit right. CFO sign-off expected after the redlines return.',
      memoryStatus: 'synced',
      tags: ['legal', 'negotiation'],
    },
    {
      id: 'INT-2012',
      dealId: 'deal-northwind',
      type: 'email',
      date: iso(4, 10),
      author: 'Rhea Kapoor',
      title: 'Redlines v3 sent',
      content:
        'Sent redlines v3 with net-45 and a capped audit right. Asked for a signature date before the quarter closes.',
      memoryStatus: 'synced',
      tags: ['legal'],
    },
    {
      id: 'INT-2021',
      dealId: 'deal-vertex',
      type: 'call',
      date: iso(22, 11),
      duration: 26,
      author: 'Arjun Mehta',
      title: 'Discovery — Dr. Iyer, Head of Ops',
      content:
        'Vertex wants renewal visibility across 9 clinics. Dr. Iyer is the sponsor but has no budget authority. Security questionnaire was promised two weeks ago and has not arrived.',
      memoryStatus: 'synced',
      tags: ['discovery'],
    },
    {
      id: 'INT-2022',
      dealId: 'deal-vertex',
      type: 'note',
      date: iso(8, 16),
      author: 'Arjun Mehta',
      title: 'Champion changed teams',
      content:
        'Dr. Iyer moved to a regional role. No replacement sponsor identified. Two follow-ups unanswered.',
      memoryStatus: 'pending',
      tags: ['champion', 'risk'],
    },
    {
      id: 'INT-2031',
      dealId: 'deal-lumen',
      type: 'meeting',
      date: iso(9, 13),
      duration: 45,
      author: 'Rhea Kapoor',
      title: 'Pilot readout — 3 of 5 regions',
      content:
        'Pilot readout: 3 of 5 regional teams hit the adoption target. Lumen wants the remaining two regions in phase two. Commercials agreed at ₹31,00,000 for 18 months.',
      memoryStatus: 'synced',
      tags: ['pilot', 'commercial'],
    },
    {
      id: 'INT-2032',
      dealId: 'deal-lumen',
      type: 'email',
      date: iso(3, 9),
      author: 'Rhea Kapoor',
      title: 'Rollout sequencing options',
      content:
        'Sent two rollout options. They prefer starting with the two underperforming regions to prove the fix before full rollout.',
      memoryStatus: 'synced',
      tags: ['rollout'],
    },
    {
      id: 'INT-2041',
      dealId: 'deal-kestrel',
      type: 'email',
      date: iso(24, 15),
      author: 'Dev Sharma',
      title: 'Proposal sent — no response',
      content:
        'Proposal sent to the buying committee. They asked for a data-processing agreement and then went quiet. Two chasers sent.',
      memoryStatus: 'synced',
      tags: ['proposal', 'silence'],
    },
    {
      id: 'INT-2042',
      dealId: 'deal-kestrel',
      type: 'note',
      date: iso(11, 17),
      author: 'Dev Sharma',
      title: 'Compliance wants a DPA annex',
      content:
        'Their compliance team needs a DPA annex covering data retention and sub-processors. We have the standard DPA but not the annex.',
      memoryStatus: 'pending',
      tags: ['compliance'],
    },
    {
      id: 'INT-2051',
      dealId: 'deal-halcyon',
      type: 'meeting',
      date: iso(14, 10),
      duration: 30,
      author: 'Arjun Mehta',
      title: 'Pricing review — per-site model requested',
      content:
        'Halcyon runs 14 sites and wants a per-site price, not per-seat. Their renewal window closes in 3 weeks. Procurement will compare against their incumbent.',
      memoryStatus: 'synced',
      tags: ['pricing', 'procurement'],
    },
    {
      id: 'INT-2061',
      dealId: 'deal-orbit',
      type: 'note',
      date: iso(21, 12),
      author: 'Dev Sharma',
      title: 'Contract signed',
      content:
        '12-month contract signed for ₹6,50,000. Kickoff scheduled. Reference call agreed for next quarter.',
      memoryStatus: 'synced',
      tags: ['closed-won'],
    },
    {
      id: 'INT-2071',
      dealId: 'deal-saffron',
      type: 'email',
      date: iso(9, 14),
      author: 'Dev Sharma',
      title: 'Inbound from webinar',
      content:
        'Saffron Media requested a demo after the renewal-risk webinar. 210 employees, 40 sales seats. Discovery call booked.',
      memoryStatus: 'synced',
      tags: ['inbound'],
    },
    {
      id: 'INT-2081',
      dealId: 'deal-meridian',
      type: 'call',
      date: iso(16, 11),
      duration: 28,
      author: 'Rhea Kapoor',
      title: 'Qualification — after-sales operations',
      content:
        'Meridian wants renewal and service-contract visibility for 1,200 after-sales seats. The dealer-network data owner must confirm which regions share a CRM before scope is signed off.',
      memoryStatus: 'synced',
      tags: ['qualification', 'scope'],
    },
    {
      id: 'INT-2082',
      dealId: 'deal-meridian',
      type: 'email',
      date: iso(5, 15),
      author: 'Rhea Kapoor',
      title: 'Region list requested',
      content:
        'Sent the proposed phase-one region list: South and West dealers first. Asked for confirmation of the data owner before the technical validation.',
      memoryStatus: 'pending',
      tags: ['scope', 'follow-up'],
    },
    {
      id: 'INT-2091',
      dealId: 'deal-pelican',
      type: 'call',
      date: iso(40, 12),
      duration: 22,
      author: 'Dev Sharma',
      title: 'Loss review call',
      content:
        'Pelican renewed with the incumbent because it bundled maintenance into the existing contract. They asked us to reach out again before the October renewal window.',
      memoryStatus: 'synced',
      tags: ['closed-lost', 'renewal'],
    },
  ],

  concerns: [
    {
      id: 'con-acme-1',
      dealId: 'deal-acme',
      label: 'Security & compliance sign-off',
      detail:
        'Sandeep Rao requires SOC 2 Type II, ISO 27001 and the latest pen-test summary before legal review starts.',
      category: 'security',
      severity: 'critical',
      status: 'open',
      raisedAt: iso(41),
      sourceInteractionIds: ['INT-1042', 'INT-1044'],
    },
    {
      id: 'con-acme-2',
      dealId: 'deal-acme',
      label: 'Data residency in India',
      detail: 'Customer data must stay in the Mumbai region; no offshore processing.',
      category: 'security',
      severity: 'high',
      status: 'open',
      raisedAt: iso(41),
      sourceInteractionIds: ['INT-1042'],
    },
    {
      id: 'con-acme-3',
      dealId: 'deal-acme',
      label: 'Budget frozen until Q1 FY27',
      detail:
        'New vendor spend is frozen until February. A 10-seat pilot can be carved out of the existing budget.',
      category: 'budget',
      severity: 'critical',
      status: 'open',
      raisedAt: iso(15),
      sourceInteractionIds: ['INT-1045', 'INT-1046'],
    },
    {
      id: 'con-acme-4',
      dealId: 'deal-acme',
      label: 'Procurement contract terms',
      detail: 'Nikhil Shetty wants a 12-month termination-for-convenience clause.',
      category: 'commercial',
      severity: 'medium',
      status: 'open',
      raisedAt: iso(33),
      sourceInteractionIds: ['INT-1043'],
    },
    {
      id: 'con-vertex-1',
      dealId: 'deal-vertex',
      label: 'No executive sponsor',
      detail: 'Original champion moved teams; no replacement with budget authority identified.',
      category: 'champion',
      severity: 'critical',
      status: 'open',
      raisedAt: iso(8),
      sourceInteractionIds: ['INT-2022'],
    },
    {
      id: 'con-kestrel-1',
      dealId: 'deal-kestrel',
      label: 'DPA annex outstanding',
      detail: 'Compliance needs a retention and sub-processor annex; silence for 3 weeks.',
      category: 'compliance',
      severity: 'high',
      status: 'open',
      raisedAt: iso(11),
      sourceInteractionIds: ['INT-2042'],
    },
    {
      id: 'con-halcyon-1',
      dealId: 'deal-halcyon',
      label: 'Per-site pricing requested',
      detail: 'Buyer wants a per-site price across 14 sites instead of per-seat licensing.',
      category: 'commercial',
      severity: 'high',
      status: 'open',
      raisedAt: iso(14),
      sourceInteractionIds: ['INT-2051'],
    },
    {
      id: 'con-northwind-1',
      dealId: 'deal-northwind',
      label: 'Payment terms net-60',
      detail: 'Legal asked for net-60; we proposed net-45.',
      category: 'commercial',
      severity: 'low',
      status: 'open',
      raisedAt: iso(12),
      sourceInteractionIds: ['INT-2011', 'INT-2012'],
    },
    {
      id: 'con-meridian-1',
      dealId: 'deal-meridian',
      label: 'Dealer-network data owner not confirmed',
      detail: 'No named owner yet for the CRM data mapping; scope sign-off depends on it.',
      category: 'champion',
      severity: 'medium',
      status: 'open',
      raisedAt: iso(5),
      sourceInteractionIds: ['INT-2081', 'INT-2082'],
    },
  ],

  objections: [
    {
      id: 'obj-acme-1',
      dealId: 'deal-acme',
      label: 'No legal review without SOC 2 Type II + ISO 27001 evidence',
      status: 'open',
      raisedAt: iso(41),
      owner: 'Rhea Kapoor',
      sourceInteractionIds: ['INT-1042', 'INT-1044'],
    },
    {
      id: 'obj-acme-2',
      dealId: 'deal-acme',
      label: 'Needs 12-month termination for convenience',
      status: 'open',
      raisedAt: iso(33),
      owner: 'Legal',
      sourceInteractionIds: ['INT-1043'],
    },
    {
      id: 'obj-acme-3',
      dealId: 'deal-acme',
      label: 'Will not approve spend while vendor budget is frozen',
      status: 'open',
      raisedAt: iso(15),
      owner: 'Priya Nair',
      sourceInteractionIds: ['INT-1045'],
    },
    {
      id: 'obj-acme-4',
      dealId: 'deal-acme',
      label: 'No AI training on customer data',
      status: 'resolved',
      raisedAt: iso(33),
      resolvedAt: iso(33),
      owner: 'Rhea Kapoor',
      sourceInteractionIds: ['INT-1043'],
    },
    {
      id: 'obj-vertex-1',
      dealId: 'deal-vertex',
      label: 'Security questionnaire not returned',
      status: 'open',
      raisedAt: iso(22),
      owner: 'Arjun Mehta',
      sourceInteractionIds: ['INT-2021'],
    },
    {
      id: 'obj-halcyon-1',
      dealId: 'deal-halcyon',
      label: 'Seat-based pricing does not fit a 14-site estate',
      status: 'open',
      raisedAt: iso(14),
      owner: 'Arjun Mehta',
      sourceInteractionIds: ['INT-2051'],
    },
    {
      id: 'obj-kestrel-1',
      dealId: 'deal-kestrel',
      label: 'DPA annex must be signed before committee review',
      status: 'open',
      raisedAt: iso(11),
      owner: 'Dev Sharma',
      sourceInteractionIds: ['INT-2042'],
    },
  ],
})

/* ------------------------------------------------------------------ store */

let cache = null

function load() {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      cache = JSON.parse(raw)
      if (!Array.isArray(cache.tasks)) {
        cache.tasks = []
        save(cache)
      }
      return cache
    }
  } catch {
    /* ignore corrupt storage */
  }
  cache = seed()
  save(cache)
  return cache
}

function save(next) {
  cache = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    /* storage may be unavailable — demo still works in memory */
  }
}

export function resetDemoData() {
  cache = seed()
  save(cache)
}

const delay = (ms = 260) => new Promise((r) => setTimeout(r, ms))
const uid = (prefix) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`

const byDateDesc = (a, b) => new Date(b.date) - new Date(a.date)

const CONCERN_RE = /\b(concerns?|security review|compliance review|data residency)\b/i
const OBJECTION_RE = /\b(unresolved|still pending|has not approved|blocked|blocker|will not proceed)\b/i
const RESOLVED_RE = /\b(resolved|unblocked|approved|cleared)\b/i
const NEGATION_RE = /\b(?:no|never|(?:was|were|did|is|are) not)\b/i

/**
 * Keep demo concerns/objections in step with edits the same way the backend
 * does: resolution notes close open signals, and new risk wording creates one.
 */
function applyInteractionEffects(db, deal, item) {
  const text = String(item.content || '')
  const sourceIds = [item.id]
  if (RESOLVED_RE.test(text) && !OBJECTION_RE.test(text) && !NEGATION_RE.test(text)) {
    for (const signal of [...db.concerns, ...db.objections]) {
      if (signal.dealId === deal.id && signal.status === 'open') {
        signal.status = 'resolved'
        signal.resolvedAt = item.date
        signal.sourceInteractionIds = [...new Set([...(signal.sourceInteractionIds ?? []), ...sourceIds])]
      }
    }
    return
  }
  const has = (list) =>
    list.some((s) => s.dealId === deal.id && (s.sourceInteractionIds ?? []).includes(item.id))
  if (CONCERN_RE.test(text) && !NEGATION_RE.test(text) && !has(db.concerns)) {
    db.concerns.push({
      id: uid('con'),
      dealId: deal.id,
      label: 'Concern mentioned',
      detail: text,
      category: 'general',
      severity: 'medium',
      status: 'open',
      raisedAt: item.date,
      sourceInteractionIds: sourceIds,
    })
  }
  if (OBJECTION_RE.test(text) && !has(db.objections)) {
    db.objections.push({
      id: uid('obj'),
      dealId: deal.id,
      label: 'Possible unresolved objection',
      detail: text,
      status: 'open',
      raisedAt: item.date,
      owner: deal.owner || '',
      sourceInteractionIds: sourceIds,
    })
  }
}

function dealWithMeta(deal, db) {
  const interactions = db.interactions.filter((i) => i.dealId === deal.id).sort(byDateDesc)
  return {
    ...deal,
    lastInteractionAt: interactions[0]?.date ?? deal.createdAt,
    interactionCount: interactions.length,
    openObjections: db.objections.filter((o) => o.dealId === deal.id && o.status === 'open').length,
    openConcerns: db.concerns.filter((c) => c.dealId === deal.id && c.status === 'open').length,
  }
}

function dealDetail(deal, db) {
  return {
    ...dealWithMeta(deal, db),
    interactions: db.interactions.filter((i) => i.dealId === deal.id).sort(byDateDesc),
    concerns: db.concerns.filter((c) => c.dealId === deal.id),
    objections: db.objections.filter((o) => o.dealId === deal.id),
  }
}

function findDeal(db, id) {
  const deal = db.deals.find((d) => d.id === id)
  if (!deal) {
    const err = new Error('Deal not found')
    err.status = 404
    throw err
  }
  return deal
}

/* ---------------------------------------------------------------- queries */

export const demo = {
  async dashboard() {
    await delay()
    const db = load()
    const deals = db.deals.map((d) => dealWithMeta(d, db))
    const openDeals = deals.filter((d) => !['Closed Won', 'Closed Lost'].includes(d.stage))
    const interactions = [...db.interactions].sort(byDateDesc)

    const weekAgo = Date.now() - 7 * 864e5
    return {
      metrics: {
        totalDeals: deals.length,
        pipelineValue: openDeals.reduce((sum, d) => sum + d.value, 0),
        atRiskDeals: deals.filter((d) => d.status === 'At Risk').length,
        recentActivity: interactions.filter((i) => new Date(i.date).getTime() >= weekAgo).length,
        wonValue: deals.filter((d) => d.stage === 'Closed Won').reduce((s, d) => s + d.value, 0),
      },
      deals: deals.sort((a, b) => new Date(b.lastInteractionAt) - new Date(a.lastInteractionAt)),
      interactions: interactions.slice(0, 6).map((i) => ({
        ...i,
        company: deals.find((d) => d.id === i.dealId)?.company ?? 'Unknown',
      })),
      pipeline: ['Discovery', 'Qualification', 'Proposal', 'Negotiation', 'Closed Won', 'Closed Lost']
        .map((stage) => {
          const items = deals.filter((d) => d.stage === stage)
          return { stage, count: items.length, value: items.reduce((s, d) => s + d.value, 0) }
        })
        .filter((row) => row.count > 0),
    }
  },

  async listDeals({ search = '' } = {}) {
    await delay(180)
    const db = load()
    const q = search.trim().toLowerCase()
    return db.deals
      .map((d) => dealWithMeta(d, db))
      .filter((d) => !q || d.company.toLowerCase().includes(q) || d.owner.toLowerCase().includes(q))
      .sort((a, b) => new Date(b.lastInteractionAt) - new Date(a.lastInteractionAt))
  },

  async getDeal(id) {
    await delay(200)
    const db = load()
    return dealDetail(findDeal(db, id), db)
  },

  async createDeal(body) {
    await delay(420)
    const db = load()
    const deal = {
      id: uid('deal'),
      company: body.company,
      value: Number(body.value) || 0,
      currency: 'INR',
      stage: body.stage || 'Discovery',
      status: body.status || 'New',
      owner: body.owner || 'Rhea Kapoor',
      industry: body.industry || '',
      location: '',
      employees: '',
      createdAt: new Date().toISOString(),
      healthScore: 60,
      summary: body.summary || '',
    }
    db.deals.unshift(deal)
    save(db)
    return dealWithMeta(deal, db)
  },

  async importDeals(bodies) {
    await delay(350)
    const db = load()
    const deals = bodies.map((body) => ({
      id: uid('deal'),
      company: body.company,
      value: Number(body.value),
      currency: 'INR',
      stage: body.stage,
      status: body.status,
      owner: null,
      industry: '',
      location: '',
      employees: '',
      createdAt: new Date().toISOString(),
      healthScore: 60,
      summary: '',
    }))
    db.deals.unshift(...deals)
    save(db)
    return deals.map((deal) => dealWithMeta(deal, db))
  },

  async updateDeal(id, body) {
    await delay(280)
    const db = load()
    const deal = findDeal(db, id)
    if (body.company !== undefined) deal.company = body.company
    if (body.value !== undefined) deal.value = Number(body.value) || 0
    if (body.stage !== undefined) deal.stage = body.stage
    if (body.status !== undefined) deal.status = body.status
    save(db)
    return dealDetail(deal, db)
  },

  async deleteDeal(id) {
    await delay(280)
    const db = load()
    findDeal(db, id)
    db.deals = db.deals.filter((d) => d.id !== id)
    db.interactions = db.interactions.filter((i) => i.dealId !== id)
    db.concerns = db.concerns.filter((c) => c.dealId !== id)
    db.objections = db.objections.filter((o) => o.dealId !== id)
    save(db)
  },

  async listTasks() {
    await delay(180)
    return [...(load().tasks ?? [])].sort((a, b) => {
      if (!a.due_date) return b.due_date ? 1 : 0
      if (!b.due_date) return -1
      return a.due_date.localeCompare(b.due_date)
    })
  },

  async createTask(body) {
    await delay(260)
    const db = load()
    const task = {
      id: uid('task'),
      title: body.title,
      description: body.description || '',
      deal_id: body.dealId || null,
      due_date: body.dueDate || null,
      status: 'open',
      created_at: new Date().toISOString(),
    }
    db.tasks.unshift(task)
    save(db)
    return task
  },

  async updateTask(id, body) {
    await delay(220)
    const db = load()
    const task = db.tasks.find((item) => item.id === id)
    if (!task) {
      const err = new Error('Task not found')
      err.status = 404
      throw err
    }
    if (body.title !== undefined) task.title = body.title
    if (body.description !== undefined) task.description = body.description
    if (body.dealId !== undefined) task.deal_id = body.dealId || null
    if (body.dueDate !== undefined) task.due_date = body.dueDate || null
    if (body.status !== undefined) task.status = body.status
    save(db)
    return task
  },

  async deleteTask(id) {
    await delay(220)
    const db = load()
    if (!db.tasks.some((task) => task.id === id)) {
      const err = new Error('Task not found')
      err.status = 404
      throw err
    }
    db.tasks = db.tasks.filter((task) => task.id !== id)
    save(db)
  },

  async addInteraction(dealId, body) {
    await delay(400)
    const db = load()
    const deal = db.deals.find((d) => d.id === dealId)
    if (!deal) {
      const err = new Error('Deal not found')
      err.status = 404
      throw err
    }
    const item = {
      id: `INT-${Math.floor(3000 + Math.random() * 6000)}`,
      dealId,
      type: body.type || 'note',
      date: body.date || new Date().toISOString(),
      author: body.author || 'Rhea Kapoor',
      title: body.title || 'Customer note',
      content: body.content,
      memoryStatus: 'pending',
      tags: body.tags || [],
    }
    db.interactions.unshift(item)
    applyInteractionEffects(db, deal, item)
    save(db)
    return item
  },

  async updateInteraction(dealId, interactionId, body) {
    await delay(260)
    const db = load()
    const item = db.interactions.find((i) => i.dealId === dealId && i.id === interactionId)
    if (!item) {
      const err = new Error('Interaction not found')
      err.status = 404
      throw err
    }
    if (body.type !== undefined) item.type = body.type
    if (body.title !== undefined) item.title = body.title
    if (body.content !== undefined) item.content = body.content
    item.memoryStatus = 'pending'
    applyInteractionEffects(db, findDeal(db, dealId), item)
    save(db)
    return item
  },

  async deleteInteraction(dealId, interactionId) {
    await delay(260)
    const db = load()
    const exists = db.interactions.some((i) => i.dealId === dealId && i.id === interactionId)
    if (!exists) {
      const err = new Error('Interaction not found')
      err.status = 404
      throw err
    }
    db.interactions = db.interactions.filter((i) => !(i.dealId === dealId && i.id === interactionId))
    const strip = (list) =>
      list
        .map((s) => ({
          ...s,
          sourceInteractionIds: (s.sourceInteractionIds ?? []).filter((sid) => sid !== interactionId),
        }))
        .filter((s) => s.dealId !== dealId || (s.sourceInteractionIds ?? []).length > 0)
    db.concerns = strip(db.concerns)
    db.objections = strip(db.objections)
    save(db)
  },

  async briefing(dealId) {
    await delay(900)
    const db = load()
    const deal = db.deals.find((d) => d.id === dealId)
    if (!deal) {
      const err = new Error('Deal not found')
      err.status = 404
      throw err
    }
    return buildBriefing(deal, db)
  },

  async ask(dealId, question) {
    await delay(700)
    const db = load()
    const deal = db.deals.find((d) => d.id === dealId)
    if (!deal) {
      const err = new Error('Deal not found')
      err.status = 404
      throw err
    }
    return answerQuestion(deal, db, question)
  },

  async intelligence() {
    await delay(240)
    const db = load()
    const deals = db.deals.map((d) => dealWithMeta(d, db))
    return {
      deals,
      concerns: db.concerns,
      objections: db.objections,
      interactions: [...db.interactions].sort(byDateDesc),
    }
  },
}

/* --------------------------------------------------------------- briefing */

const recommendationFor = (concern, deal) => {
  switch (concern.category) {
    case 'security':
      return 'Walk in with the SOC 2 Type II report, ISO 27001 certificate and the latest pen-test summary. Send the same pack to Sandeep 24 hours before the call so legal can start in parallel.'
    case 'budget':
      return 'Reframe the ask as a 10-seat, fixed-scope pilot funded from the current budget, with a 6-week ROI model. Put the full rollout on the February agenda instead of the December one.'
    case 'commercial':
      return 'Bring two commercial options: a standard 12-month term and a 9-month term with a termination-for-convenience clause priced in. Let procurement choose rather than negotiate.'
    case 'champion':
      return 'Map a second sponsor before the next call. Ask the former champion for an introduction to the new operations lead and confirm who owns the budget.'
    case 'compliance':
      return 'Send the DPA annex with retention and sub-processor details. Offer a 30-minute compliance call to close it in one pass.'
    default:
      return `Confirm the next step in writing after the meeting and log it against the ${deal.company} timeline the same day.`
  }
}

function buildBriefing(deal, db) {
  const interactions = db.interactions.filter((i) => i.dealId === deal.id).sort(byDateDesc)
  const concerns = db.concerns.filter((c) => c.dealId === deal.id)
  const objections = db.objections.filter((o) => o.dealId === deal.id)
  const openObjections = objections.filter((o) => o.status === 'open')
  const recent = interactions.slice(0, 3)
  const first = interactions[interactions.length - 1]

  const spanDays = first ? Math.round((Date.now() - new Date(first.date)) / 864e5) : 0

  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
  const industryKnown =
    deal.industry && !['unspecified', '—', '-', ''].includes(String(deal.industry).toLowerCase())
  const overview = interactions.length
    ? `${deal.company} is ${industryKnown ? `a ${deal.industry.toLowerCase()} account` : 'an account'} in ${deal.stage} stage worth ${money(deal.value)}, owned by ${deal.owner}. ${plural(interactions.length, 'interaction')} are on record over ${plural(Math.max(spanDays, 1), 'day')}. The most recent signal is from ${new Date(interactions[0].date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}: ${interactions[0].title}.`
    : `${deal.company} is a new ${deal.stage} opportunity worth ${money(deal.value)}. No interactions have been captured yet, so this briefing is based on deal metadata only.`

  const developments = recent.map((i) => `${i.title} — ${i.content.split('. ')[0]}.`)

  const suggestedQuestions = []
  concerns.forEach((c) => {
    if (c.category === 'security')
      suggestedQuestions.push('What evidence does their security team still need?')
    if (c.category === 'budget')
      suggestedQuestions.push('What is the smallest pilot they can approve now?')
    if (c.category === 'commercial')
      suggestedQuestions.push('Which commercial terms are still unresolved?')
    if (c.category === 'champion')
      suggestedQuestions.push('Who is the active executive sponsor?')
  })
  suggestedQuestions.push(
    'What should I open with in the next meeting?',
    'What objections remain unresolved?',
  )

  const recommendations = []
  ;[...concerns].sort((a, b) => sev(b.severity) - sev(a.severity)).forEach((c) => {
    if (recommendations.length < 3) recommendations.push(recommendationFor(c, deal))
  })
  if (!recommendations.length)
    recommendations.push(
      'Capture the next interaction in DealMind so the briefing stays accurate, then confirm the buying committee and the decision date.',
    )

  const riskLevel =
    deal.status === 'At Risk' || openObjections.length >= 2
      ? 'High'
      : deal.status === 'Stalled'
        ? 'Medium'
        : 'Low'

  const sourceIds = [
    ...new Set([
      ...concerns.flatMap((c) => c.sourceInteractionIds ?? []),
      ...openObjections.flatMap((o) => o.sourceInteractionIds ?? []),
      ...recent.map((i) => i.id),
    ]),
  ]
  const byId = new Map(interactions.map((i) => [i.id, i]))
  const references = sourceIds
    .map((id) => byId.get(id))
    .filter(Boolean)
    .sort(byDateDesc)
    .slice(0, 6)
    .map((i) => ({
      interactionId: i.id,
      date: i.date,
      type: i.type,
      quote: i.content.split('. ').slice(0, 2).join('. '),
    }))

  return {
    dealId: deal.id,
    generatedAt: new Date().toISOString(),
    riskLevel,
    headline:
      openObjections.length || concerns.length
        ? deal.status === 'At Risk'
          ? `${deal.company} is at risk: ${plural(openObjections.length, 'open objection')} and ${plural(concerns.length, 'tracked concern')}.`
          : `${deal.company} is in ${deal.stage.toLowerCase()} with ${plural(openObjections.length, 'open objection')}.`
        : `${deal.company} has no captured objections or concerns yet — log the next interaction to ground this briefing.`,
    customerOverview: overview,
    previousConcerns: concerns.map((c) => ({
      id: c.id,
      label: c.label,
      detail: c.detail,
      severity: c.severity,
      status: c.status,
      sourceInteractionIds: c.sourceInteractionIds,
    })),
    recentDevelopments: developments,
    unresolvedObjections: openObjections.map((o) => ({
      id: o.id,
      label: o.label,
      sourceInteractionIds: o.sourceInteractionIds,
    })),
    suggestedQuestions: [...new Set(suggestedQuestions)].slice(0, 5),
    recommendations,
    references,
  }
}

const sev = (s) => ({ critical: 3, high: 2, medium: 1, low: 0 })[s] ?? 0

/* --------------------------------------------------------------- Q&A engine */

const dayLabel = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

/** Verbatim excerpt: whole content when short, otherwise the first two sentences. */
const quoteOf = (interaction) => {
  const text = String(interaction?.content || '').trim()
  if (text.length <= 220) return text
  const excerpt = text.split('. ').slice(0, 2).join('. ')
  return excerpt.length < text.length ? `${excerpt.replace(/\.?$/, '')}…` : excerpt
}

const INTENTS = [
  {
    id: 'summary',
    match: /summar|what happened|history|recap|overview|so far|catch me up|timeline|tell me about/i,
    build: (deal, _hits, _concerns, _objections, all) => {
      if (!all.length) return null
      const ordered = [...all].sort((a, b) => new Date(a.date) - new Date(b.date))
      const lines = ordered.map(
        (i) => `• ${dayLabel(i.date)} — ${i.title || i.type} (${i.id}): ${quoteOf(i)}`,
      )
      return {
        text: `${deal.company} has ${ordered.length} recorded interaction${ordered.length === 1 ? '' : 's'} at the ${deal.stage} stage:\n${lines.join('\n')}`,
        sources: ordered,
      }
    },
  },
  {
    id: 'risk',
    match: /\brisk|at.risk|health|stuck|stalled|behind|danger|red flag|going wrong|why.*(lose|lost|slow)/i,
    build: (deal, hits, concerns, objections) => {
      const open = objections.filter((o) => o.status === 'open')
      const ranked = [...concerns].sort((a, b) => sev(b.severity) - sev(a.severity))
      if (!open.length && !ranked.length && !['At Risk', 'Stalled'].includes(deal.status)) return null
      const lines = []
      lines.push(
        `Recorded status is “${deal.status}” with a health score of ${deal.healthScore ?? '—'} and ${open.length} open objection${open.length === 1 ? '' : 's'} out of ${objections.length} on record.`,
      )
      if (ranked.length) {
        lines.push('Top concerns by severity:')
        ranked.slice(0, 3).forEach((c) => lines.push(`• ${c.label} (${c.severity}) — ${c.detail}`))
      }
      if (open.length) {
        lines.push('Still unresolved:')
        open.slice(0, 3).forEach((o) => lines.push(`• ${o.label}`))
      }
      const quote = ranked[0]?.sourceInteractionIds?.[0]
        ? hits.find((h) => h.id === ranked[0].sourceInteractionIds[0])
        : hits[0]
      if (quote) lines.push(`The strongest source is ${quote.id}: “${quoteOf(quote)}”`)
      return { text: lines.join('\n'), sources: quote ? [quote] : hits }
    },
  },
  {
    id: 'actions',
    match: /next step|action|follow.?up|what should i do|to.?do|recommend|how do i (unblock|close|win)/i,
    build: (deal, hits, concerns, objections) => {
      const ranked = [...concerns].sort((a, b) => sev(b.severity) - sev(a.severity))
      const open = objections.filter((o) => o.status === 'open')
      if (!ranked.length && !open.length) return null
      const steps = ranked.slice(0, 3).map((c, idx) => `${idx + 1}. ${recommendationFor(c, deal)}`)
      if (open.length && steps.length < 4) {
        steps.push(`${steps.length + 1}. Close the objection “${open[0].label}” and confirm the outcome in writing.`)
      }
      return { text: `Suggested next steps for ${deal.company}:\n${steps.join('\n')}`, sources: hits }
    },
  },
  {
    id: 'security',
    match: /security|compliance|soc|iso|pen.?test|dpa|residency|data/i,
    build: (deal, hits, concerns, objections) => {
      const c = concerns.filter((x) => x.category === 'security' || x.category === 'compliance')
      if (!c.length && !hits.length) return null
      const openSecurity = (objections ?? []).some(
        (o) => o.status === 'open' && /soc|iso|security|compliance|pen.?test/i.test(o.label),
      )
      return {
        text: `${deal.company} raised security and compliance as the gating item. ${
          c.length ? c.map((x) => x.detail).join(' ') : `In ${hits[0].id} they said: “${hits[0].content.split('. ').slice(0, 2).join('. ')}.”`
        } ${
          openSecurity
            ? 'Their legal team will not start review until that evidence lands, so treat it as a hard blocker rather than a nice-to-have.'
            : ''
        }`.trim(),
        sources: hits,
      }
    },
  },
  {
    id: 'postponement',
    match: /postpon|delay|budget|freez|why.*(late|slow)|q1|defer/i,
    build: (deal, hits, concerns) => {
      const c = concerns.find((x) => x.category === 'budget')
      const quote = hits.find((h) => /budget|postpon|frozen/i.test(h.content))
      if (!c && !quote) return null
      return {
        text: `The purchase was postponed because ${c ? c.detail : 'the buyer froze new vendor spend.'} ${
          quote ? `In ${quote.id} the buyer said: “${quote.content.split('. ').slice(0, 2).join('. ')}.”` : ''
        } A 10-seat pilot funded from the existing budget is the only path that can move this quarter.`.trim(),
        sources: quote ? [quote] : hits,
      }
    },
  },
  {
    id: 'pilot',
    match: /pilot|smallest|carve|trial|roi|cheapest|start small/i,
    build: (deal, hits, concerns) => {
      const pilotNotes = hits.filter((h) => /pilot|10-seat|roi/i.test(h.content))
      const budget = concerns.find((x) => x.category === 'budget')
      if (!pilotNotes.length && !budget) return null
      const lead = pilotNotes[0]
      return {
        text: `A 10-seat pilot is the smallest thing ${deal.company} can approve from the existing budget without waiting for the Q1 FY27 cycle.${
          lead ? ` In ${lead.id}: “${lead.content.split('. ').slice(0, 2).join('. ')}.”` : ''
        } ${budget ? `It directly addresses the “${budget.label}” concern.` : ''} Bring a fixed 6-week scope and an ROI model to the next call.`,
        sources: pilotNotes.length ? pilotNotes : hits,
      }
    },
  },
  {
    id: 'objections',
    match: /objection|unresolved|blocker|pushback|concern|hold.*up|stopping/i,
    build: (deal, hits, concerns, objections) => {
      const open = objections.filter((o) => o.status === 'open')
      if (!open.length) return null
      const gate = open.find((o) => /soc|iso|security|compliance|pen.?test|dpa|legal/i.test(o.label))
      return {
        text: `${open.length} objection${open.length === 1 ? '' : 's'} remain open on ${deal.company}:\n${open
          .map((o) => `• ${o.label}`)
          .join('\n')}\n${
          gate
            ? `“${gate.label}” is the gate that blocks everything else.`
            : 'Assign an owner and a date to each item before the next call.'
        }`,
        sources: hits,
      }
    },
  },
  {
    id: 'next-meeting',
    match: /next meeting|prepare|agenda|tomorrow|discuss|open with|brief/i,
    build: (deal, hits, concerns) => {
      const ranked = [...concerns].sort((a, b) => sev(b.severity) - sev(a.severity))
      const top = ranked[0]
      if (!top) {
        const recent = hits[0]
        return recent
          ? {
              text: `No risks are recorded yet for ${deal.company}. Open the meeting by confirming what you heard in ${recent.id} (“${quoteOf(recent)}”) and agree the single next step with a date.`,
              sources: [recent],
            }
          : null
      }
      const lead =
        top.category === 'security'
          ? 'Open with the security path: bring SOC 2 Type II, ISO 27001 and the latest pen-test summary, and send them to the security lead 24 hours before the call.'
          : top.category === 'budget'
            ? 'Open with the smallest thing they can approve now: a fixed-scope pilot funded from the current budget, with a short ROI model.'
            : top.category === 'commercial'
              ? 'Open with two commercial options instead of a discount, and ask which terms their procurement team can approve this quarter.'
              : top.category === 'champion'
                ? 'Open by confirming who now owns the budget and the decision, and ask for an introduction to that person.'
                : `Open with the highest-risk item: ${top.label}.`
      const next = ranked[1]
      const quote = hits.find((h) => (top.sourceInteractionIds ?? []).includes(h.id)) ?? hits[0]
      return {
        text: `${lead}${next ? ` Then address “${next.label}”.` : ''} Finish by agreeing the next date and who signs. The single highest-risk item is “${top.label}”.${quote ? ` Source ${quote.id}: “${quoteOf(quote)}”` : ''}`,
        sources: quote ? [quote] : hits,
      }
    },
  },
  {
    id: 'champion',
    match: /champion|sponsor|stakeholder|contact|who.*(decide|sign|own|involved|approve|budget|authority|pay)|decision.maker|budget authority/i,
    build: (deal, hits, concerns, objections) => {
      const roleSuffix = /\b(Lead|Team|Manager|Director|Officer|Executive|Engineering|Review|Model|Success|Head|Desk|Ops)\b/
      const fromNotes = hits
        .flatMap((h) => h.content.match(/[A-Z][a-z]+ [A-Z][a-z]+/g) || [])
        .filter((n) => !roleSuffix.test(n))
      const fromObjections = (objections ?? [])
        .map((o) => o.owner)
        .filter((n) => n && /^[A-Z][a-z]+(?: [A-Z][a-z]+)+$/.test(n))
      const people = [...new Set([...fromNotes, ...fromObjections])].filter((n) => n !== deal.owner)
      const champion = concerns.find((c) => c.category === 'champion')
      if (!people.length && !champion) return null
      return {
        text: `The people on record for ${deal.company}: ${people.length ? people.slice(0, 6).join(', ') + '. ' : ''}Your account owner is ${deal.owner}.${champion ? ` Champion signal: ${champion.detail}` : ''} Confirm who holds budget authority before the next call — that is the gap that most often stalls a deal at this stage.`,
        sources: hits,
      }
    },
  },
  {
    id: 'pricing',
    match: /price|pricing|cost|commercial|discount|seat|value|budget|how much/i,
    build: (deal, hits, concerns) => {
      const c = concerns.find((x) => x.category === 'commercial' || x.category === 'budget')
      const quote = hits.find((h) => /price|pricing|per.?site|per.?seat|net-\d|₹|cost|budget|term/i.test(h.content))
      if (!c && !quote) return null
      return {
        text: c
          ? `Commercial position on ${deal.company}: ${c.detail} The current proposal is ${money(deal.value)}.${quote ? ` ${quote.id}: “${quoteOf(quote)}”` : ''} Prepare a fallback option instead of a discount so procurement has something to choose between.`
          : `No formal commercial concern is recorded on ${deal.company}. The closest pricing signal is ${quote.id}: “${quoteOf(quote)}”. The current proposal is ${money(deal.value)}.`,
        sources: quote ? [quote] : hits,
      }
    },
  },
  {
    id: 'competitor',
    match: /compet|incumbent|alternative|versus|\bvs\b|other vendor|renewal window/i,
    build: (deal, hits) => {
      const quote = hits.find((h) => /compet|incumbent|alternative|other vendor|renewal|bundl/i.test(`${h.title} ${h.content}`))
      if (!quote) return null
      return {
        text: `On competitive pressure for ${deal.company}, ${quote.id} is the relevant record: “${quoteOf(quote)}” Ask what would make them switch and whether the renewal window is fixed.`,
        sources: [quote],
      }
    },
  },
]

function answerQuestion(deal, db, question) {
  const interactions = db.interactions.filter((i) => i.dealId === deal.id).sort(byDateDesc)
  const concerns = db.concerns.filter((c) => c.dealId === deal.id)
  const objections = db.objections.filter((o) => o.dealId === deal.id)

  const words = question.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3)
  const scored = interactions
    .map((i) => {
      const hay = `${i.title} ${i.content} ${(i.tags || []).join(' ')}`.toLowerCase()
      const score = words.reduce((s, w) => s + (hay.includes(w) ? 1 : 0), 0)
      return { i, score }
    })
    .sort((a, b) => b.score - a.score)

  const hits = scored.filter((s) => s.score > 0).map((s) => s.i).slice(0, 3)
  const context = hits.length ? hits : interactions.slice(0, 8)
  const evidenceFor = hits.length ? hits : interactions.slice(0, 2)

  const sourced = (list) => {
    const unique = []
    list.filter(Boolean).forEach((item) => {
      if (!unique.some((u) => u.id === item.id)) unique.push(item)
    })
    return unique.slice(0, 3)
  }
  const evidenceOf = (list) =>
    list.map((i) => ({
      interactionId: i.id,
      date: i.date,
      type: i.type,
      snippet: quoteOf(i),
    }))

  for (const intent of INTENTS) {
    if (!intent.match.test(question)) continue
    const built = intent.build(deal, context, concerns, objections, interactions)
    if (built) {
      // Prefer the sources the intent explicitly relied on; otherwise cite the
      // records whose IDs or quoted text actually appear in the answer.
      const mentioned = interactions.filter((i) => built.text.includes(i.id))
      const quoted = interactions.filter((i) => {
        const quote = quoteOf(i)
        const probe = quote.replace(/…$/, '').slice(0, 40)
        return probe.length > 12 && built.text.includes(probe)
      })
      const explicit = built.sources ?? []
      const chosen = explicit.length
        ? sourced([...explicit, ...mentioned, ...quoted])
        : sourced([...mentioned, ...quoted, ...evidenceFor])
      return {
        answer: built.text,
        evidence: evidenceOf(chosen),
        confidence: hits.length ? 'high' : chosen.length ? 'medium' : 'low',
      }
    }
  }

  if (hits.length) {
    return {
      answer: `Here is what the record shows for ${deal.company}:\n${hits
        .map((h) => `• ${dayLabel(h.date)} — ${h.title}: ${h.content.split('. ')[0]}.`)
        .join('\n')}\nAsk me about security, the budget freeze, pricing or the next meeting to go deeper.`,
      evidence: evidenceOf(hits),
      confidence: 'medium',
    }
  }

  return {
    answer: `I do not have a strong match for that in the ${deal.company} record yet. The captured interactions cover ${interactions.length} conversations; try asking about security, the budget freeze, unresolved objections, pricing or the next meeting.`,
    evidence: [],
    confidence: 'low',
  }
}
