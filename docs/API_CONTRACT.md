# DealMind — API Contract (Frontend ↔ Backend)

Status: **proposed by the frontend, ready for backend agreement.**
Owner of the frontend side: `frontend/src/services/api.js` (all network calls live there — no URLs in components).

The frontend already works end-to-end without a backend (labelled demo mode). As soon as the
backend answers `GET /api/health`, every screen switches to live data automatically — there is no
build step or config change beyond `VITE_API_BASE_URL`.

---

## 1. Connection & conventions

| Item | Value |
| --- | --- |
| Base URL | `VITE_API_BASE_URL` (default `http://localhost:8000`), no trailing slash |
| Content type | `application/json` for requests and responses |
| CORS | Must allow the frontend origin (e.g. `http://localhost:5173`) with `GET, POST, OPTIONS` and `Content-Type, Accept` headers |
| Auth | None for the hackathon build. Frontend sends no credentials. |
| Errors | Non-2xx with `{ "detail": "human readable message" }` (FastAPI default). Frontend shows `detail` to the user. |
| Naming | Frontend sends **camelCase**. It accepts camelCase **or** snake_case in responses (both are normalised in `api.js`). |
| Money | Deal `value` is a number in INR (whole rupees). Frontend formats with `en-IN` grouping (`₹15,00,000`). |

### Health probe (required)

```
GET /api/health        (falls back to /health)
→ 200 { "status": "ok" }
```

The frontend probes this once at startup with a 1.8 s timeout. No 2xx answer → **Demo mode**
(amber banner, fictional sample data stored in `localStorage`). It re-probes on "Retry" / "Test".
If a later live request fails at the network level, the app drops to demo mode and says so.

---

## 2. Endpoints

### 2.1 `GET /api/dashboard`

Aggregates for the dashboard. If `metrics` is omitted the frontend derives counts from `deals`;
if `pipeline` is omitted the stage breakdown is empty, so please send it.

```json
{
  "metrics": {
    "totalDeals": 8,
    "pipelineValue": 11365000,
    "atRiskDeals": 3,
    "recentActivity": 4
  },
  "deals": [ /* Deal[] — all deals; frontend picks recent 6, open count, at-risk list */ ],
  "interactions": [ /* Interaction[] — most recent first, with "company" and "dealId" */ ],
  "pipeline": [
    { "stage": "Discovery", "count": 2, "value": 1400000 },
    { "stage": "Proposal", "count": 3, "value": 4645000 },
    { "stage": "Negotiation", "count": 2, "value": 5350000 },
    { "stage": "Closed Won", "count": 1, "value": 650000 }
  ]
}
```

- `metrics.pipelineValue` = sum of open deals (exclude `Closed Won`, `Closed Lost`).
- `metrics.recentActivity` = interactions in the last 7 days.
- Each item in `interactions` may include `"company": "Acme Technologies"` for display.

### 2.2 `GET /api/deals?search=`

Optional `search` query (company / owner). Response: `{ "deals": Deal[] }` (a bare array is also accepted).

### 2.3 `POST /api/deals`

Request (all fields validated on the frontend before sending):

```json
{ "company": "Acme Technologies", "value": 1500000, "stage": "Proposal", "status": "At Risk" }
```

Response `201`: `{ "deal": Deal }` (or the deal object directly). **`id` is required** — the frontend
navigates to `/deals/:id` after creation.

- `stage` ∈ `Discovery | Qualification | Proposal | Negotiation | Closed Won | Closed Lost`
- `status` ∈ `New | On Track | At Risk | Stalled | Won | Lost`

### 2.4 `GET /api/deals/:id`

Response `200`: `{ "deal": DealDetail }` where `DealDetail` = `Deal` + `interactions`, `concerns`, `objections`.
Response `404` → the UI shows **Deal not found**.

### 2.5 `GET /api/deals/:id/interactions` *(optional)*

`{ "interactions": Interaction[] }`. Implemented in `api.js` for completeness; the deal-detail screen
reads `interactions` from `GET /api/deals/:id`.

### 2.6 `POST /api/deals/:id/interactions`

Request:

```json
{ "type": "note", "title": "Legal needs the pen-test summary", "content": "Sandeep needs ...", "date": "2026-12-17T10:00:00Z" }
```

- `type` ∈ `note | call | email | meeting`
- `title` and `date` are optional (`title` is derived from the first line of `content`). Server should
  default `date` to now, `author` to the current user, `memoryStatus` to `"pending"`.
- Response `201`: `{ "interaction": Interaction }`.

After a successful POST the frontend **re-fetches `GET /api/deals/:id`** to render the persisted timeline.

### 2.7 `POST /api/deals/:id/briefing`

No request body. The backend generates the briefing from the deal's stored interactions/concerns/objections.

Response `200` — `Briefing`:

```json
{
  "generatedAt": "2026-12-17T10:42:00Z",
  "riskLevel": "high",
  "headline": "Acme Technologies is at risk: 3 open objections and 4 tracked concerns.",
  "customerOverview": "Acme Technologies is a enterprise SaaS account in Proposal stage worth ₹15,00,000 …",
  "previousConcerns": [
    { "id": "c1", "label": "Security & compliance sign-off", "detail": "SOC 2 Type II + ISO 27001 required.", "severity": "critical", "status": "open", "sourceInteractionIds": ["INT-1042", "INT-1044"] }
  ],
  "recentDevelopments": ["Champion confirms a 10-seat pilot path — Priya confirmed …"],
  "unresolvedObjections": [
    { "id": "o1", "label": "No legal review without SOC 2 Type II + ISO 27001 evidence", "sourceInteractionIds": ["INT-1042"] }
  ],
  "suggestedQuestions": ["What evidence does their security team still need?"],
  "recommendations": ["Walk in with the SOC 2 Type II report, ISO 27001 certificate …"],
  "references": [
    { "interactionId": "INT-1046", "date": "2026-12-11T12:00:00Z", "type": "email", "quote": "Priya confirmed a 10-seat pilot …" }
  ]
}
```

Accepted aliases (snake_case): `generated_at`, `risk_level`, `customer_overview`, `previous_concerns`,
`recent_developments`, `unresolved_objections`, `suggested_questions`, `source_interaction_ids`,
`interaction_id`.

- `riskLevel` ∈ `high | medium | low` (drives the badge).
- String items are tolerated for `previousConcerns` / `unresolvedObjections` / `recentDevelopments`.
- `references[].interactionId` **must match `Interaction.id`** on the deal so citation chips can jump to
  and highlight the timeline entry.

### 2.8 `POST /api/deals/:id/ask`

Request: `{ "question": "Why was the purchase postponed?" }`

Response `200`:

```json
{
  "answer": "The purchase was postponed because new vendor spend is frozen …\n• …",
  "confidence": "high",
  "evidence": [
    { "interactionId": "INT-1045", "date": "2026-12-02T17:00:00Z", "type": "call", "snippet": "Priya called to say new vendor spend is frozen …" }
  ]
}
```

- `answer` is plain text. Newlines start new paragraphs; lines beginning with `• ` render as bullets.
- `evidence` items may be plain interaction-ID strings instead of objects.
- Accepted aliases: `response`/`text`/`message` for answer; `sources`/`citations` for evidence.

### 2.9 `GET /api/intelligence` *(optional — powers fuller `/intelligence` page)*

```json
{
  "deals": [ /* Deal[] with openObjections count */ ],
  "concerns": [ /* Concern[] across deals */ ],
  "objections": [ /* Objection[] across deals */ ],
  "interactions": [ /* Interaction[] across deals */ ]
}
```

If absent, the page calls `GET /api/deals` only: "Deals needing attention" still works, while
"Recurring concerns" and "Memory health" show an honest "needs `/api/intelligence`" state.

---

## 3. Object shapes

### Deal
| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | required, URL-safe |
| `company` | string | required |
| `value` | number | INR |
| `currency` | string | optional, default `"INR"` |
| `stage` | string | see enum above |
| `status` | string | see enum above |
| `owner` | string | optional |
| `industry`, `location`, `employees`, `website` | string | optional, shown in the deal header |
| `summary` | string | optional one-liner shown under the header and on at-risk cards |
| `healthScore` | number 0–100 | optional; drives the health bar (hidden as "not scored yet" if absent) |
| `createdAt` | ISO date | optional |
| `lastInteractionAt` | ISO date | optional; derived from latest interaction when possible |
| `interactionCount` | number | optional; shown on the Deals table |
| `openObjections` | number | optional; shown on at-risk cards |

Accepted snake_case: `company_name`, `deal_value`, `deal_stage`, `deal_status`, `owner_name`,
`health_score`, `created_at`, `last_interaction_at`, `interaction_count`, `open_objections`.

### Interaction
| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | required (e.g. `INT-1045` or a UUID — both display fine) |
| `dealId` | string | required in lists |
| `type` | string | `note \| call \| email \| meeting` |
| `date` | ISO date | when the interaction happened |
| `title` | string | short headline |
| `content` | string | full text |
| `author` | string | optional |
| `duration` | number | minutes, optional (calls/meetings) |
| `tags` | string[] | optional |
| `memoryStatus` | string | `synced \| pending \| failed` (defaults to `synced` if omitted) |

### Concern
`id`, `label`, `detail`, `category` (`security | budget | commercial | champion | compliance | general`),
`severity` (`critical | high | medium | low`), `status` (`open | resolved`), `raisedAt`, `sourceInteractionIds[]`.

### Objection
`id`, `label`, `status` (`open | resolved`), `raisedAt`, `owner`, `sourceInteractionIds[]`.

---

## 4. Seed data the demo expects

The primary demonstration account should exist as `deal-acme` (or be created through the UI):

- **Company:** Acme Technologies · **Value:** ₹15,00,000 · **Stage:** Proposal · **Status:** At Risk
- **Concerns:** security & compliance sign-off (SOC 2 Type II, ISO 27001, pen-test summary), India data residency, budget frozen until Q1 FY27, 12-month termination-for-convenience request.
- **Interactions (oldest → newest):** discovery call → security questionnaire email → demo + procurement → security review stalled note → call postponing purchase to Q1 FY27 → email confirming a 10-seat pilot path → internal Q4 coverage note.
- **Memory statuses:** at least one `synced`, one `pending`, one `failed` so the timeline shows all three states.
- A few other deals across Discovery / Negotiation / Closed Won, at least two more `At Risk` / `Stalled`.

`frontend/src/services/demo.js` contains the exact seed used in demo mode and can be used as a
fixture reference.

---

## 5. Not in the contract yet (not implemented in the UI)

- `PATCH /api/deals/:id` — editing deal value/stage/status.
- `PATCH /api/deals/:id/objections/:objectionId` — resolving objections.
- `GET /api/notifications` — alerts (bell shows an honest "not connected" popover).
- Auth / user profile / seats — the user shown ("Rhea Kapoor") is static.
- Interaction edit/delete, attachments, pagination.

Any of these can be added later; the UI marks them as unavailable instead of faking them.
