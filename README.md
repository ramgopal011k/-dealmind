# DealMind — AI Sales Intelligence

DealMind helps B2B sales teams remember every customer conversation, surface risk and walk into
the next meeting prepared. This repository contains both halves of the product:

- **`frontend/`** — React 19 + Vite 8 + Tailwind CSS v4 + React Router 7 app.
- **`backend/`** — FastAPI + SQLAlchemy API with Groq briefings/Q&A and optional Hindsight memory.

Without a configured backend the production frontend runs an **interactive demo** with clearly
labelled fictional data stored in the browser. Point `VITE_API_BASE_URL` at the backend and every
screen reads and writes live data.

---

## Run it locally

**Backend** (Python 3.12):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env       # add GROQ_API_KEY for AI briefing/Q&A
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Frontend** (Node 20.19+ / 22.12+):

```bash
cd frontend
npm ci
npm run dev          # http://localhost:5173
```

Create `backend/.env` from `.env.example` and set `SUPABASE_URL` and `SUPABASE_ANON_KEY` for
your Supabase project. Then create `frontend/.env`:

```bash
VITE_API_BASE_URL=http://localhost:8000
# Required for live API access. Use values from the same Supabase project as the backend.
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
# Optional — only if the backend sets API_KEY
VITE_API_KEY=
```

In Supabase Auth URL Configuration, allow `http://localhost:5173/login` and the deployed
frontend's `/login` URL for email confirmation and password recovery redirects. The anon key is
public; never put a Supabase service-role key in the frontend.

- **Backend and Supabase configured** → users sign in before accessing live data; the API verifies
  their Supabase access token and keeps each user's deals and tasks isolated.
- **No backend URL and no Supabase configuration** → the app goes straight into the labelled
  interactive demo (no error banner). Sample data lives in a separate seeded workspace with
  example deals in Qualification, Proposal, Negotiation, Closed Lost and Closed Won.
- **Live API configured without Supabase frontend credentials** → the app blocks access and shows
  the required configuration instead of requesting protected data.
- **Backend URL configured but unreachable** → the app stays usable with demo data, shows
  "backend unreachable" and offers Retry in the top bar and Settings. A failed live request never
  silently switches the data source; the UI surfaces the error.

Scripts: `npm run dev`, `npm run build`, `npm run preview`, `npm run lint`, `npm test` (Node test
runner for pure helpers in `lib/format.js` and normalisers in `services/api.js`).

---

## Demo script (≈ 2 minutes)

1. **Dashboard `/`** — metrics, "Needs you today" priority queue, weighted pipeline, pipeline by
   stage, recent deals and recent interactions.
2. Open **Acme Technologies** from Recent deals (or **Deals → Acme Technologies**).
3. **Deal detail** opens on the **Briefing** tab. In demo mode the briefing is prepared
   automatically; live mode generates it on **Generate briefing**. Tabs switch between Briefing,
   Timeline and Concerns & objections without leaving the deal.
4. Each briefing finding shows numbered citation chips. Click a chip → the Timeline tab opens,
   scrolls to and highlights that interaction.
5. Ask a question in **Ask DealMind** (such as *"What is the smallest pilot they can approve now?"*).
   Answers stream in demo mode and cite the interactions they came from.
6. Edit or delete an interaction from the timeline (edit, then safe confirmation). Memory is
   re-synced; a resolution note clears earlier concerns/objections on that deal.
7. Use **Edit** / **Delete** on the deal header to change company, value, stage or recorded status.
   A high derived risk shows `At Risk` without overwriting the stored status.
8. **Deals `/deals`** — search (synced to `?search=`), stage chips including Qualification and
   Closed Lost, status filter, sorting, responsive cards, and edit/delete actions.
9. **Intelligence `/intelligence`** — value at risk, deals needing attention, recurring concern
   clusters, memory sync health, and **Ask the portfolio** for computed cross-deal summaries.
10. **Settings `/settings`** — real connection details, optional API key hint, reset demo data,
    and an honest list of what is still out of scope.

Try asking: *"What did this customer say about security?"*, *"Why was the purchase postponed?"*,
*"What objections remain unresolved?"*, *"What should I discuss in the next meeting?"*,
*"What is the pricing?"*, *"Who is involved and who decides?"*

---

## Backend highlights

- `GET /api/health` — connection probe.
- `GET /api/dashboard`, `GET /api/deals?search=`, `POST /api/deals`.
- `GET /api/deals/{id}`, `PATCH /api/deals/{id}`, `DELETE /api/deals/{id}`.
- `GET|POST /api/deals/{id}/interactions` (aliases `/notes`),
  `PATCH|DELETE /api/deals/{id}/interactions/{interaction_id}` (aliases `/notes/...`).
- `POST /api/deals/{id}/briefing`, `POST /api/deals/{id}/ask`.
- `GET /api/intelligence` — portfolio deals, concerns, objections and interactions.
- Stored deal `status` is preserved; `risk_level`, `recorded_status`, `open_concerns` and
  `open_objections` are derived without overwriting user data. Resolution notes clear prior
  concerns/objections. Weak "blocked" notes are objections but only strong wording raises risk.
- AI citations are verified against the deal's records; unverifiable citations are dropped rather
  than failing the whole response.
- Groq calls use configurable timeout and retries. Env: `GROQ_API_KEY`, `GROQ_MODEL`,
  `GROQ_TIMEOUT_SECONDS`, `GROQ_MAX_RETRIES`.
- Every `/api` route except `/api/health` requires a Supabase bearer token. Deals, interactions,
  and tasks are scoped to the verified user. Configure backend `SUPABASE_URL` and
  `SUPABASE_ANON_KEY`, and matching frontend `VITE_SUPABASE_URL` and
  `VITE_SUPABASE_ANON_KEY`.
- Optional `API_KEY`: when set, it is an additional `X-API-Key` requirement, not a substitute
  for Supabase Auth.
- Built-in in-memory per-client rate limit (`RATE_LIMIT_PER_MINUTE`, default 240/min) returns
  `429` with `Retry-After`. `0` disables it.
- CORS allows `GET, POST, PATCH, DELETE, OPTIONS` and `Content-Type, Accept, X-API-Key,
  Authorization, apikey`.

Full endpoint and payload details: [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md).

---

## Deployment

- **Backend container**: `backend/Dockerfile` (Python 3.12-slim, Uvicorn on port 8000).

  ```bash
  docker build -t dealmind-api ./backend
  docker run -p 8000:8000 -e SUPABASE_URL=... -e SUPABASE_ANON_KEY=... -e SUPABASE_DB_URL=... -e CORS_ORIGINS=https://your-frontend.vercel.app dealmind-api
  ```

  Configure `SUPABASE_URL` and `SUPABASE_ANON_KEY` for token verification. Use
  `SUPABASE_DB_URL` for durable Postgres storage; the container's SQLite file is not suitable for
  persistent production data. Set `CORS_ORIGINS` to the deployed frontend origin.
- **Frontend**: static build from `frontend/` (`npm run build` → `dist/`). `frontend/vercel.json`
  configures Vite and SPA rewrites for Vercel; `frontend/public/_redirects` does the same for
  Netlify. Set `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in the
  hosting provider's build environment. The frontend Vercel configuration deploys only the web
  app; the FastAPI backend must also be hosted and reachable at `VITE_API_BASE_URL`.
- **CI**: `.github/workflows/ci.yml` runs backend `pytest` and frontend `npm ci`, lint, tests and
  build on pushes to `main`, `frontend`, `codex/**` and on pull requests.

---

## Repository layout

```
frontend/                 React + Vite + Tailwind v4 app
  src/services/api.js     single API layer: URLs, headers, normalisers, connection state
  src/services/demo.js    seeded demo workspace + local briefing/Q&A engine
  src/components/         Shell (sidebar/topbar/mobile nav), Briefing, Timeline, AskPanel, Cite, primitives
  src/pages/              Dashboard, Deals, DealDetail, Intelligence, Settings, NotFound
  src/lib/                format helpers + tests, useAsync, useConnection
backend/                  FastAPI API, services, schemas, tests, Dockerfile
docs/API_CONTRACT.md      endpoint contract, payloads, aliases, status fields
```

## Not implemented (honestly marked in the UI)

- Notifications/alerts, authentication/accounts, user profiles, team/seat management.
- Manual objection resolution UI (resolution is via a note containing `resolved`, `approved`,
  `unblocked` or `cleared`) and a dedicated concerns/objections CRUD screen.
- Pagination, attachments/file uploads, dark/light theme switch.
- The demo-mode AI is a deterministic keyword engine over the seeded workspace, not an LLM; live
  mode delegates briefing and Q&A to the backend.
