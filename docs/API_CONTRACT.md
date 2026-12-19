# DealMind — API Contract (Frontend ↔ Backend)

Status: **implemented by `backend/` in this repository.** The frontend contract below stays
backward-compatible with snake_case or camelCase payloads.
Owner of the frontend side: `frontend/src/services/api.js` (all network calls live there — no URLs in components).

The frontend already works end-to-end without a backend (labelled interactive demo). When a backend
is configured (`VITE_API_BASE_URL`), it answers `GET /api/health` and every screen switches to live
data. Production builds with no `VITE_API_BASE_URL` go straight to demo mode without probing.

---

## 1. Connection & conventions

| Item | Value |
| --- | --- |
| Base URL | `VITE_API_BASE_URL` (default `http://localhost:8000`), no trailing slash |
| Content type | `application/json` for requests and responses |
| CORS | Allow the frontend origin (e.g. `http://localhost:5173`) with `GET, POST, PATCH, DELETE, OPTIONS` and `Content-Type, Accept, X-API-Key, Authorization, apikey` headers |
| Auth | Every `/api` route except `/api/health` requires a Supabase access token in `Authorization: Bearer <access-token>`. The backend validates it with Supabase Auth and scopes data by the verified user UUID. |
| Auth configuration | Backend: `SUPABASE_URL`, `SUPABASE_ANON_KEY`. Frontend: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Use the same Supabase project on both sides; never use a service-role key in the frontend. |
| Optional shared key | If the backend sets `API_KEY`, every protected `/api` route also requires `X-API-Key`; frontend sends `VITE_API_KEY`. This is an additional check, not a replacement for Supabase Auth. |
| Rate limit | In-memory per-client sliding window, default 240 requests/minute (`RATE_LIMIT_PER_MINUTE`, `0` disables). Exceeding it returns `429` with `Retry-After`. |
| Errors | Non-2xx with `{ "detail": "human readable message" }` (FastAPI default). Validation `detail` arrays are flattened by the frontend into `field: message`. |
| Naming | Frontend sends **camelCase**. It accepts camelCase **or** snake_case in responses (both are normalised in `api.js`). |
| Money | Deal `value` is a number in INR (whole rupees). Frontend formats with `en-IN` grouping (`₹15,00,000`). |

### Health probe (required)

```
GET /api/health        (falls back to /health)
→ 200 { "status": "ok" }
```

The frontend probes this once at startup with a 1.8 s timeout. In local development the default
base is `http://localhost:8000`; production builds without `VITE_API_BASE_URL` skip probing and use
the interactive demo directly. Protected API data is never requested before Supabase session
validation. Missing Supabase configuration blocks access when the API is live. A backend that is
unreachable uses clearly labelled demo data; a failed live request surfaces its error rather than
silently switching data sources.

All deals, tasks, and their interactions belong to the authenticated Supabase user. Requests for
another user's records return `404`. Existing database rows without an owner remain unassigned and
are not exposed to authenticated users.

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
- Summary responses include derived `risk_level` (`Low | Medium | High`), `recorded_status`,
  `open_concerns`, `open_objections`, `interaction_count`, `last_interaction_at`, `currency`.
  The stored `status` is never overwritten by derived risk; the frontend shows `At Risk` when
  `risk_level` is `High` for an open deal while retaining `recordedStatus`.

### 2.3a `PATCH /api/deals/:id`

Partial update. Any subset of `{ "company": "…", "value": 1500000, "stage": "Negotiation", "status": "On Track" }`
(snake_case aliases `company_name`, `deal_value` also accepted). Returns `200` with `DealDetail`.

### 2.3b `DELETE /api/deals/:id`

Deletes the deal, its interactions and derived signals. Returns `204`. The frontend confirms first
and navigates back to `/deals`. Tasks linked to the deleted deal are preserved with `deal_id: null`.

### 2.3c `POST /api/deals/import`

Bulk-imports `1` to `500` deals for the authenticated user. Request:

```json
{
  "deals": [
    { "company": "Acme Technologies", "value": 1500000, "stage": "Proposal", "status": "On Track" }
  ]
}
```

Returns `201` with the created `DealSummary[]`. The entire payload is validated before insertion and
the database writes run in one transaction; invalid rows do not leave partial imports. CSV parsing
and stage/status validation are performed by the frontend before calling this endpoint.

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
Backend interaction responses include `memory_status` (computed from `memory_sync_status`) and the
timestamp field `timestamp`; both are normalised by the frontend. The backend also serves the same
routes under `/api/deals/:id/notes`.

### 2.6a `PATCH /api/deals/:id/interactions/:interaction_id`

Partial edit of `{ "type", "title", "content", "date" }`. Returns `200` with the updated
`Interaction`. When Hindsight is configured the edited record is re-synced to memory.

### 2.6b `DELETE /api/deals/:id/interactions/:interaction_id`

Returns `204`. The interaction is removed from the timeline and memory references.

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
- The backend verifies model citations against stored interactions and only returns verified
  references/evidence; invalid citations are dropped rather than failing the response.
- Resolution notes (`resolved`, `approved`, `unblocked`, `cleared` in interaction content) clear
  earlier open concerns/objections for the deal. A weak "blocked" note is tracked as an open
  objection with medium severity; strong wording raises risk.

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

### 2.9 `GET /api/intelligence` *(implemented — powers `/intelligence`)*

```json
{
  "deals": [ /* DealSummary[] with openObjections count and risk_level */ ],
  "concerns": [ /* Signal[] across deals, each with deal_id */ ],
  "objections": [ /* Signal[] across deals, each with deal_id */ ],
  "interactions": [ /* Interaction[] across deals with company_name */ ]
}
```

The frontend also tolerates an older backend without this route (404 falls back to `GET /api/deals`
and marks signal sections incomplete). Portfolio-level "Ask the portfolio" summaries are computed
in the browser from the loaded deals, concerns and objections.

### 2.10 Tasks and follow-ups

`GET /api/tasks` returns all tasks ordered by `due_date` ascending (null dates last), then by `id`
ascending.

`POST /api/tasks` creates a task and returns `201`:

```json
{
  "title": "Send the security documents",
  "description": "Include the SOC 2 report.",
  "deal_id": 12,
  "due_date": "2027-01-20"
}
```

`title` is required. `description` defaults to an empty string; `deal_id` and `due_date` are
optional and may be null. A non-null `deal_id` must reference an existing deal; otherwise the
request returns `404`.

`PATCH /api/tasks/:task_id` applies a partial update to `title`, `description`, `deal_id`,
`due_date`, or `status`. `deal_id` and `due_date` may be cleared with null. `status` is `open` or
`done` and defaults to `open`. `DELETE /api/tasks/:task_id` returns `204`.

All task responses have this shape:

```json
{
  "id": 31,
  "title": "Send the security documents",
  "description": "Include the SOC 2 report.",
  "deal_id": 12,
  "due_date": "2027-01-20",
  "status": "open",
  "created_at": "2026-12-19T12:06:00Z"
}
```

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
| `healthScore` | number 0–100 | optional; drives the health ring (hidden as "not scored yet" if absent; `0` is valid) |
| `recordedStatus` | string | stored status from backend `recorded_status` / `status` |
| `riskLevel` | string | `Low \| Medium \| High` derived from `risk_level`; High on an open deal displays `At Risk` |
| `openConcerns` | number | optional count of open concerns |
| `createdAt` | ISO date | optional |
| `lastInteractionAt` | ISO date | optional; derived from latest interaction when possible |
| `interactionCount` | number | optional; shown on the Deals table |
| `openObjections` | number | optional; shown on at-risk cards |

Accepted snake_case: `company_name`, `deal_value`, `deal_stage`, `deal_status`, `owner_name`,
`health_score`, `created_at`, `last_interaction_at`, `interaction_count`, `open_objections`,
`open_concerns`, `recorded_status`, `risk_level`.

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

### Concern / Signal
`id`, `deal_id`, `label`, `detail`, `category` (`security | budget | commercial | champion | compliance | general`),
`severity` (`critical | high | medium | low`), `status` (`open | resolved`), `raised_at`, `source_interaction_ids[]`.

### Objection / Signal
`id`, `deal_id`, `label`, `detail`, `status` (`open | resolved`), `raised_at`, `owner`, `source_interaction_ids[]`, `severity`.

### Task
| Field | Type | Notes |
| --- | --- | --- |
| `id` | integer | required |
| `title` | string | required |
| `description` | string | defaults to `""` |
| `deal_id` | integer or null | optional; unassigned when its deal is deleted |
| `due_date` | `YYYY-MM-DD` or null | optional |
| `status` | `open \| done` | defaults to `open` |
| `created_at` | ISO datetime | required |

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
